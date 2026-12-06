import re
from dataclasses import dataclass
from typing import Optional

from app.schemas.ai import CitationOut, CourseContextInput


@dataclass
class CourseChunk:
    source_title: str
    text: str


class CourseContextRetriever:
    """Lightweight keyword/TF retriever grounding AI answers in authorized course material."""

    @staticmethod
    def _tokenize(text: str) -> set[str]:
        return {tok for tok in re.findall(r"[a-zA-Z0-9]{2,}", text.lower())}

    def build_chunks(self, context: Optional[CourseContextInput]) -> list[CourseChunk]:
        if not context:
            return []

        chunks: list[CourseChunk] = []
        for raw in context.chunks:
            src = str(raw.get("source_title") or raw.get("sourceTitle") or "Course Section").strip()
            body = str(raw.get("content") or raw.get("snippet") or "").strip()
            if body:
                chunks.append(CourseChunk(source_title=src, text=body[:500]))

        if context.title or context.subtitle or context.description:
            level_tag = f" ({context.level})" if context.level else ""
            overview = " ".join(
                part for part in [context.title, context.subtitle, context.description] if part
            )
            chunks.append(
                CourseChunk(
                    source_title=f"Course: {context.title or 'Overview'}{level_tag}",
                    text=overview[:500],
                )
            )

        if context.learning_outcomes:
            chunks.append(
                CourseChunk(
                    source_title="Learning Outcomes",
                    text="; ".join(context.learning_outcomes)[:400],
                )
            )

        for section in context.sections:
            sec_title = str(section.get("title", "Section"))
            sec_desc = str(section.get("description", ""))
            if sec_desc:
                chunks.append(CourseChunk(source_title=sec_title, text=sec_desc[:350]))
            for lesson in section.get("lessons", []):
                les_title = str(lesson.get("title", "Lesson"))
                les_desc = str(lesson.get("description", ""))
                les_text = f"{les_title}. {les_desc}".strip()
                chunks.append(
                    CourseChunk(
                        source_title=f"{sec_title} › {les_title}",
                        text=les_text[:350],
                    )
                )

        # Deduplicate preserving order
        seen: set[tuple[str, str]] = set()
        unique: list[CourseChunk] = []
        for c in chunks:
            key = (c.source_title, c.text)
            if key not in seen:
                seen.add(key)
                unique.append(c)

        return unique

    def retrieve(
        self,
        query: str,
        context: Optional[CourseContextInput],
        top_k: int = 3,
    ) -> list[CitationOut]:
        chunks = self.build_chunks(context)
        if not chunks:
            return []

        q_tokens = self._tokenize(query)
        scored: list[tuple[int, int, CourseChunk]] = []
        for idx, chunk in enumerate(chunks):
            c_tokens = self._tokenize(f"{chunk.source_title} {chunk.text}")
            overlap = len(q_tokens & c_tokens)
            scored.append((overlap, -idx, chunk))

        scored.sort(reverse=True)
        selected = [
            CitationOut(source_title=chunk.source_title, snippet=chunk.text[:220])
            for overlap, _neg_idx, chunk in scored[:top_k]
            if overlap > 0 or len(chunks) <= top_k
        ]
        if not selected and chunks:
            selected = [CitationOut(source_title=chunks[0].source_title, snippet=chunks[0].text[:220])]
        return selected

