export type UserRole = 'admin' | 'teacher' | 'student';

export interface User {
  readonly id: string;
  readonly username: string;
  readonly role: UserRole;
  readonly classes: readonly string[];
}

export interface Assignment {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly classes: readonly string[];
  readonly maxMarks: number;
  readonly deadline: string;
}

export interface Submission {
  readonly id: string;
  readonly assignmentId: string;
  readonly studentId: string;
  readonly files: readonly { name: string; content: string }[];
  readonly grade: number | null;
  readonly feedback: string | null;
  readonly submittedAt: string;
}

export interface ExecutionResult {
  readonly language: string;
  readonly stdout: string;
  readonly stderr: string;
  readonly exitCode: number;
  readonly durationMs: number;
  readonly timedOut: boolean;
}
