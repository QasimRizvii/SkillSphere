import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type {
  ConversationDto,
  CourseDetailDto,
  DirectMessageDto,
  DiscussionThreadDto,
  EnrollmentDto,
  LiveSessionDto,
  NotificationDto,
  PublicUserDto,
} from "@skillsphere/shared-types";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "@/routes/AppRouter";
import * as communityService from "@/services/communityService";
import * as courseService from "@/services/courseService";
import * as learningService from "@/services/learningService";
import { useAuthStore } from "@/store/authStore";

function makeLearner(overrides: Partial<PublicUserDto> = {}): PublicUserDto {
  return {
    id: "learner-1",
    fullName: "Amina Learner",
    email: "amina@example.com",
    capabilities: { learner: true, teacher: false },
    teacherStatus: "none",
    adminRole: "none",
    isEmailVerified: true,
    status: "active",
    headline: "Full-Stack Student",
    bio: "",
    timezone: "UTC",
    preferredLanguage: "en",
    avatarUrl: null,
    lastLoginAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

const SAMPLE_COURSE: CourseDetailDto = {
  id: "course-1",
  teacherId: "teacher-1",
  teacherProfileId: "tp-1",
  instructor: {
    userId: "teacher-1",
    displayName: "Prof. Kavya Rao",
    headline: "Distributed Systems Mentor",
    expertiseAreas: ["WebSockets"],
    isVerifiedEducator: true,
  },
  title: "Realtime Apps with Socket.IO",
  slug: "realtime-apps",
  subtitle: "Build live classrooms and chat.",
  description: "Full architectural guide to Socket.IO rooms, presence, and live workshops.",
  categoryId: "cat-1",
  categoryName: "Engineering",
  categorySlug: "engineering",
  level: "intermediate",
  language: "English",
  thumbnailUrl: null,
  promoVideoMeta: null,
  pricing: { isFree: true, amount: 0, currency: "INR" },
  learningOutcomes: ["Master Socket.IO room authorization"],
  prerequisites: [],
  tags: ["socketio"],
  sections: [
    {
      sectionId: "sec-1",
      title: "Module 1",
      description: "",
      order: 0,
      lessons: [
        {
          lessonId: "les-1",
          title: "Socket Handshake Security",
          description: "Authenticate connections cleanly.",
          type: "article",
          durationMinutes: 10,
          isFreePreview: true,
          mediaAssetKey: null,
          order: 0,
        },
      ],
    },
  ],
  totalDurationMinutes: 10,
  totalLessons: 1,
  status: "published",
  ratingAverage: 0,
  ratingCount: 0,
  enrollmentCount: 15,
  publishedAt: new Date().toISOString(),
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  reviewSummary: { ratingAverage: 0, ratingCount: 0, recentReviews: [] },
};

const ACTIVE_ENROLLMENT: EnrollmentDto = {
  id: "enr-1",
  userId: "learner-1",
  courseId: "course-1",
  courseTitle: "Realtime Apps with Socket.IO",
  courseSlug: "realtime-apps",
  status: "active",
  enrolledAt: new Date().toISOString(),
  lastAccessedAt: new Date().toISOString(),
  lastLessonId: "les-1",
  progressPercent: 50,
  completedLessonsCount: 0,
  totalLessonsSnapshot: 1,
  completedAt: null,
  certificateId: null,
  certificateNumber: null,
};

function renderAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("SkillSphere AI M7 Live Classes, Inbox, Notifications, Discussions & Reviews UI", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: "mock-token",
      user: makeLearner(),
      isInitialized: true,
    });
    vi.spyOn(communityService, "listNotifications").mockResolvedValue({
      notifications: [
        {
          id: "notif-1",
          userId: "learner-1",
          type: "live_session_starting",
          title: "Live Room Open",
          body: "Socket Office Hours just started.",
          link: "/live-classes",
          isRead: false,
          createdAt: new Date().toISOString(),
        } satisfies NotificationDto,
      ],
      unreadCount: 1,
    });
    vi.spyOn(communityService, "markNotificationRead").mockImplementation(async (id) => ({
      id,
      userId: "learner-1",
      type: "live_session_starting",
      title: "Live Room Open",
      body: "Socket Office Hours just started.",
      link: "/live-classes",
      isRead: true,
      createdAt: new Date().toISOString(),
    }));
  });

  it("supports live class registration, join attendance, and notification bell interaction", async () => {
    const user = userEvent.setup();

    let registered = false;
    const baseSession: LiveSessionDto = {
      id: "sess-1",
      teacherId: "teacher-1",
      teacherName: "Prof. Kavya Rao",
      courseId: null,
      title: "Socket.IO Office Hours",
      description: "Live walkthrough of room authorization.",
      scheduledStartAt: new Date(Date.now() + 3_600_000).toISOString(),
      durationMinutes: 45,
      maxSeats: 25,
      registeredCount: 3,
      accessMode: "public_free",
      status: "live",
      providerName: "sandbox",
      recordingUrl: null,
      isRegistered: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    vi.spyOn(communityService, "listLiveSessions").mockImplementation(async () => [
      {
        ...baseSession,
        isRegistered: registered,
        registeredCount: registered ? 4 : 3,
      },
    ]);
    vi.spyOn(communityService, "registerForLiveSession").mockImplementation(async () => {
      registered = true;
      return {
        sessionId: "sess-1",
        userId: "learner-1",
        status: "registered",
        registeredAt: new Date().toISOString(),
        joinedAt: null,
      };
    });
    vi.spyOn(communityService, "joinLiveSession").mockResolvedValue({
      session: { ...baseSession, isRegistered: true, isAttended: true },
      joinUrl: "https://meet.skillsphere.local/rooms/ss-office?sig=abc123",
      providerName: "sandbox",
      externalRoomId: "ss-office",
      attendeeStatus: "attended",
    });

    renderAt("/live-classes");

    expect(await screen.findByText(/Socket\.IO Office Hours/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Reserve Seat/i }));
    expect(await screen.findByRole("button", { name: /Join Live Room/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Join Live Room/i }));
    expect(await screen.findByText("Attendance Recorded")).toBeInTheDocument();
    expect(screen.getByText(/ss-office\?sig=abc123/i)).toBeInTheDocument();

    // Navbar notification bell
    await user.click(screen.getByRole("button", { name: /Notifications/i }));
    expect(await screen.findByText(/Live Room Open/i)).toBeInTheDocument();
  });

  it("renders Messages inbox and sends a direct message cleanly", async () => {
    const user = userEvent.setup();

    const sampleConv: ConversationDto = {
      id: "conv-1",
      participantIds: ["learner-1", "teacher-1"],
      participants: [
        { userId: "learner-1", fullName: "Amina Learner" },
        { userId: "teacher-1", fullName: "Prof. Kavya Rao", isTeacher: true },
      ],
      courseId: "course-1",
      courseTitle: "Realtime Apps with Socket.IO",
      lastMessageAt: new Date().toISOString(),
      lastMessagePreview: "Welcome to the course!",
      unreadCount: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const initialMsg: DirectMessageDto = {
      id: "msg-1",
      conversationId: "conv-1",
      senderId: "teacher-1",
      senderName: "Prof. Kavya Rao",
      body: "Welcome to the course!",
      readBy: ["teacher-1"],
      isDeleted: false,
      createdAt: new Date().toISOString(),
    };

    vi.spyOn(communityService, "listConversations").mockResolvedValue([sampleConv]);
    vi.spyOn(communityService, "getConversationMessages").mockResolvedValue({
      conversation: sampleConv,
      messages: [initialMsg],
    });
    vi.spyOn(communityService, "markConversationRead").mockResolvedValue();
    const sendSpy = vi.spyOn(communityService, "sendConversationMessage").mockResolvedValue({
      id: "msg-2",
      conversationId: "conv-1",
      senderId: "learner-1",
      senderName: "Amina Learner",
      body: "Looking forward to live office hours!",
      readBy: ["learner-1"],
      isDeleted: false,
      createdAt: new Date().toISOString(),
    });

    renderAt("/messages");

    expect(await screen.findByText(/Messages Inbox/i)).toBeInTheDocument();
    expect(await screen.findByLabelText(/Message/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^Message$/i), "Looking forward to live office hours!");
    await user.click(screen.getByRole("button", { name: /^Send$/i }));

    expect(sendSpy).toHaveBeenCalledWith("conv-1", "Looking forward to live office hours!");
    expect(await screen.findByText(/Looking forward to live office hours!/i)).toBeInTheDocument();
  });

  it("supports verified course reviews on CourseDetailPage and Q&A discussions inside CoursePlayerPage", async () => {
    const user = userEvent.setup();

    vi.spyOn(courseService, "getPublicCourseDetail").mockResolvedValue(SAMPLE_COURSE);
    vi.spyOn(learningService, "listMyEnrollments").mockResolvedValue([ACTIVE_ENROLLMENT]);
    vi.spyOn(communityService, "listCourseReviews").mockResolvedValue({
      reviews: [],
      summary: { ratingAverage: 0, ratingCount: 0, recentReviews: [] },
    });
    const reviewSpy = vi.spyOn(communityService, "upsertCourseReview").mockResolvedValue({
      review: {
        id: "rev-1",
        courseId: "course-1",
        userId: "learner-1",
        reviewerName: "Amina Learner",
        rating: 5,
        title: "Practical WebSocket examples",
        comment: "Very helpful examples and security walkthrough.",
        isHidden: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      summary: {
        ratingAverage: 5,
        ratingCount: 1,
        recentReviews: [
          {
            id: "rev-1",
            reviewerName: "Amina Learner",
            rating: 5,
            comment: "Very helpful examples and security walkthrough.",
            createdAt: new Date().toISOString(),
          },
        ],
      },
    });

    const { unmount } = renderAt("/courses/realtime-apps");
    expect(await screen.findByText(/Write a Verified Review/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Review Headline/i), "Practical WebSocket examples");
    await user.type(
      screen.getByLabelText(/Your Review/i),
      "Very helpful examples and security walkthrough.",
    );
    await user.click(screen.getByRole("button", { name: /Submit Verified Review/i }));

    expect(reviewSpy).toHaveBeenCalledWith("course-1", {
      rating: 5,
      title: "Practical WebSocket examples",
      comment: "Very helpful examples and security walkthrough.",
    });
    expect(await screen.findByText(/Verified course review saved\./i)).toBeInTheDocument();
    unmount();

    // Now test CoursePlayer Q&A Discussions
    vi.spyOn(learningService, "getCoursePlayer").mockResolvedValue({
      course: SAMPLE_COURSE,
      enrollment: ACTIVE_ENROLLMENT,
      lessonProgress: [],
    });
    vi.spyOn(communityService, "listCourseDiscussions").mockResolvedValue([]);
    const createThreadSpy = vi.spyOn(communityService, "createCourseDiscussion").mockResolvedValue({
      id: "thread-1",
      courseId: "course-1",
      lessonId: "les-1",
      authorId: "learner-1",
      authorName: "Amina Learner",
      authorRoleBadge: "learner",
      title: "How should we handle reconnects?",
      body: "Should socket rooms re-join on reconnect?",
      isPinned: false,
      isLocked: false,
      replies: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } satisfies DiscussionThreadDto);

    renderAt("/learn/realtime-apps");
    await user.click(await screen.findByRole("button", { name: /Q&A Discussions/i }));

    await user.type(
      screen.getByLabelText(/Question or Topic Title/i),
      "How should we handle reconnects?",
    );
    await user.type(
      screen.getByLabelText(/^Details$/i),
      "Should socket rooms re-join on reconnect?",
    );
    await user.click(screen.getByRole("button", { name: /Post Discussion Question/i }));

    expect(createThreadSpy).toHaveBeenCalled();
    expect(await screen.findByText(/How should we handle reconnects\?/i)).toBeInTheDocument();
  });
});
