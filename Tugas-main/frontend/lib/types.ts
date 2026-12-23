export interface PersonRef {
  id: string;
  name: string;
  email?: string;
  nimNip?: string | null;
  department?: string | null;
  role?: "TEACHER" | "STUDENT";
}

export interface MaterialItem {
  id: string;
  courseId: string;
  moduleId: string | null;
  title: string;
  description: string | null;
  type: "FILE" | "LINK" | "VIDEO";
  fileUrl: string;
  fileName: string | null;
  createdAt: string;
}

export interface MySubmission {
  id: string;
  fileUrl: string;
  fileName: string;
  note?: string | null;
  submittedAt: string;
  grade: number | null;
  feedback: string | null;
  isLate?: boolean;
  letterGrade?: string | null;
}

export interface AssignmentItem {
  id: string;
  courseId: string;
  moduleId: string | null;
  title: string;
  description: string;
  deadline: string;
  maxScore: number;
  weight: number | null;
  isExpired?: boolean;
  course?: {
    id: string;
    code: string;
    title: string;
    semester?: string;
    teacher?: { id: string; name: string };
    _count?: { enrollments: number };
  };
  module?: { id: string; weekNumber: number; title: string } | null;
  _count?: { submissions: number };
  mySubmission?: MySubmission | null;
  isSubmitted?: boolean;
  isLate?: boolean;
}

export interface CourseModuleItem {
  id: string;
  courseId: string;
  weekNumber: number;
  title: string;
  description: string | null;
  materials: MaterialItem[];
  assignments: AssignmentItem[];
}

export interface AnnouncementItem {
  id: string;
  courseId: string;
  title: string;
  content: string;
  createdAt: string;
  author: { id?: string; name: string; role?: string };
  course?: { id: string; code: string; title: string };
}

export interface CourseCardData {
  id: string;
  code: string;
  title: string;
  description: string;
  semester: string;
  credits: number;
  schedule: string | null;
  enrollCode?: string;
  color: string;
  teacher?: PersonRef;
  _count: {
    enrollments?: number;
    modules?: number;
    materials?: number;
    assignments?: number;
    announcements?: number;
  };
  progress?: {
    totalAssignments: number;
    submittedCount: number;
    pendingCount: number;
    percent: number;
  };
}

export interface CourseDetail extends CourseCardData {
  teacher: PersonRef;
  modules: CourseModuleItem[];
  assignments: AssignmentItem[];
  announcements: AnnouncementItem[];
  unassignedMaterials: MaterialItem[];
}

export interface SubmissionDetail {
  id: string;
  fileUrl: string;
  fileName: string;
  note?: string | null;
  submittedAt: string;
  grade: number | null;
  feedback: string | null;
  isLate?: boolean;
  letterGrade?: string | null;
  student: PersonRef;
}

export interface AssignmentSubmissionsResponse extends AssignmentItem {
  totalStudents: number;
  submissions: SubmissionDetail[];
  notSubmittedStudents: PersonRef[];
}

