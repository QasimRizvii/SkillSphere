function escapePdfText(input: string): string {
  return input
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

export interface CertificatePdfInput {
  certificateNumber: string;
  learnerName: string;
  courseTitle: string;
  instructorName: string;
  issuedAt: Date;
  isValid: boolean;
  verificationUrl?: string;
}

/**
 * Generates a clean single-page landscape A4 PDF 1.4 completion certificate
 * on the backend without third-party native binary dependencies.
 */
export function buildCertificatePdfBuffer(input: CertificatePdfInput): Buffer {
  const issuedDateStr = input.issuedAt.toISOString().slice(0, 10);
  const statusLabel = input.isValid ? "VERIFIED CREDENTIAL" : "REVOKED CREDENTIAL";
  const verifyUrl =
    input.verificationUrl ?? `/certificates/${encodeURIComponent(input.certificateNumber)}`;

  const learner = escapePdfText(input.learnerName.slice(0, 72));
  const course = escapePdfText(input.courseTitle.slice(0, 90));
  const instructor = escapePdfText(input.instructorName.slice(0, 72));
  const certId = escapePdfText(input.certificateNumber);
  const verify = escapePdfText(verifyUrl.slice(0, 100));

  // A4 Landscape: 842 x 595 points
  const streamLines = [
    // Subtle dark border & outer frame
    "0.97 0.98 1 rg 0 0 842 595 re f",
    "0.06 0.09 0.16 RG 2 w 28 28 786 539 re S",
    "0.39 0.40 0.95 RG 1 w 38 38 766 519 re S",
    // Top navy accent bar
    "0.06 0.09 0.16 rg 28 505 786 62 re f",
    // Header text in white
    "BT /F2 22 Tf 1 1 1 rg 56 528 Td (SkillSphere) Tj ET",
    "BT /F1 11 Tf 0.78 0.85 0.98 rg 580 530 Td (CERTIFICATE OF COMPLETION) Tj ET",
    // Main title & subtitle
    "BT /F2 13 Tf 0.39 0.40 0.95 rg 56 462 Td (" + statusLabel + ") Tj ET",
    "BT /F1 14 Tf 0.28 0.33 0.41 rg 56 420 Td (This certifies that) Tj ET",
    "BT /F2 30 Tf 0.06 0.09 0.16 rg 56 375 Td (" + learner + ") Tj ET",
    "0.88 0.91 0.94 RG 1 w 56 355 m 786 355 l S",
    "BT /F1 14 Tf 0.28 0.33 0.41 rg 56 322 Td (has successfully completed all required lessons and assessments in) Tj ET",
    "BT /F2 21 Tf 0.23 0.51 0.96 rg 56 284 Td (" + course + ") Tj ET",
    // Metadata columns
    "BT /F2 10 Tf 0.39 0.45 0.55 rg 56 175 Td (INSTRUCTOR) Tj ET",
    "BT /F1 14 Tf 0.06 0.09 0.16 rg 56 155 Td (" + instructor + ") Tj ET",
    "BT /F2 10 Tf 0.39 0.45 0.55 rg 340 175 Td (ISSUED DATE) Tj ET",
    "BT /F1 14 Tf 0.06 0.09 0.16 rg 340 155 Td (" + issuedDateStr + ") Tj ET",
    "BT /F2 10 Tf 0.39 0.45 0.55 rg 560 175 Td (CERTIFICATE ID) Tj ET",
    "BT /F2 14 Tf 0.06 0.09 0.16 rg 560 155 Td (" + certId + ") Tj ET",
    // Bottom verification line
    "0.88 0.91 0.94 RG 1 w 56 115 m 786 115 l S",
    "BT /F1 10 Tf 0.39 0.45 0.55 rg 56 85 Td (Public Verification: " + verify + ") Tj ET",
    "BT /F1 10 Tf 0.39 0.45 0.55 rg 590 85 Td (Authorized by SkillSphere Platform) Tj ET",
  ];

  const streamContent = streamLines.join("\n");
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
    `6 0 obj\n<< /Length ${Buffer.byteLength(streamContent, "utf8")} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]!).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, "utf8");
}
