const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8080';

export type LoginResponse = {
  accessToken: string;
  fullName: string;
  role: string;
  schoolName?: string;
};

export type Student = {
  id: string;
  admissionNumber: string;
  firstName: string;
  lastName?: string;
  dateOfBirth?: string;
  gender?: string;
  className?: string;
  sectionName?: string;
  guardianName?: string;
  guardianPhone?: string;
  address?: string;
};

export type StudentInput = Omit<Student, 'id'>;

export type AcademicYear = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  current: boolean;
};

export type SchoolClass = {
  id: string;
  academicYearId: string;
  name: string;
  code?: string;
  sortOrder: number;
};

export type ClassSection = {
  id: string;
  classId: string;
  name: string;
  roomNumber?: string;
  capacity: number;
};

export type SchoolRegisterInput = {
  schoolName: string;
  slug: string;
  contactEmail: string;
  contactPhone?: string;
  adminFullName: string;
  adminEmail: string;
  adminPassword: string;
};

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      message = body.message || body.error || message;
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(message);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

// --- Auth & School Onboarding ---
export function login(email: string, password: string): Promise<LoginResponse> {
  return request<LoginResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function registerSchool(input: SchoolRegisterInput): Promise<LoginResponse> {
  return request<LoginResponse>('/api/v1/auth/register-school', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

// --- Students ---
export function getStudents(token: string): Promise<Student[]> {
  return request<Student[]>('/api/v1/students', {}, token);
}

export function createStudent(token: string, input: StudentInput): Promise<Student> {
  return request<Student>('/api/v1/students', {
    method: 'POST',
    body: JSON.stringify(input),
  }, token);
}

export function updateStudent(token: string, id: string, input: StudentInput): Promise<Student> {
  return request<Student>(`/api/v1/students/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  }, token);
}

export function deactivateStudent(token: string, id: string): Promise<void> {
  return request<void>(`/api/v1/students/${id}`, {
    method: 'DELETE',
  }, token);
}

// --- Academic Structure ---
export function getAcademicYears(token: string): Promise<AcademicYear[]> {
  return request<AcademicYear[]>('/api/v1/academic/years', {}, token);
}

export function createAcademicYear(
  token: string,
  input: { name: string; startDate: string; endDate: string; setAsCurrent: boolean }
): Promise<AcademicYear> {
  return request<AcademicYear>('/api/v1/academic/years', {
    method: 'POST',
    body: JSON.stringify(input),
  }, token);
}

export function setCurrentAcademicYear(token: string, yearId: string): Promise<void> {
  return request<void>(`/api/v1/academic/years/${yearId}/set-current`, {
    method: 'PATCH',
    body: JSON.stringify({}),
  }, token);
}

export function getClasses(token: string, academicYearId: string): Promise<SchoolClass[]> {
  const params = new URLSearchParams({ academicYearId });
  return request<SchoolClass[]>(`/api/v1/academic/classes?${params.toString()}`, {}, token);
}

export function createClass(
  token: string,
  input: { academicYearId: string; name: string; code: string | null; sortOrder: number }
): Promise<SchoolClass> {
  return request<SchoolClass>('/api/v1/academic/classes', {
    method: 'POST',
    body: JSON.stringify(input),
  }, token);
}

export function getSections(token: string, classId: string): Promise<ClassSection[]> {
  const params = new URLSearchParams({ classId });
  return request<ClassSection[]>(`/api/v1/academic/sections?${params.toString()}`, {}, token);
}

export function createSection(
  token: string,
  input: { classId: string; name: string; roomNumber: string | null; capacity: number }
): Promise<ClassSection> {
  return request<ClassSection>('/api/v1/academic/sections', {
    method: 'POST',
    body: JSON.stringify(input),
  }, token);
}

// --- Admissions ---
export type AdmissionStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ENROLLED';

export type Admission = {
  id: string;
  applicationNumber: string;
  firstName: string;
  lastName?: string;
  dateOfBirth?: string;
  gender?: string;
  targetClass: string;
  targetSection?: string;
  guardianName: string;
  guardianPhone: string;
  address?: string;
  status: AdmissionStatus;
  notes?: string;
  createdAt?: string;
};

export type AdmissionInput = {
  applicationNumber: string;
  firstName: string;
  lastName?: string;
  dateOfBirth?: string;
  gender?: string;
  targetClass: string;
  targetSection?: string;
  guardianName: string;
  guardianPhone: string;
  address?: string;
  notes?: string;
};

export function getAdmissions(token: string): Promise<Admission[]> {
  return request<Admission[]>('/api/v1/admissions', {}, token);
}

export function createAdmission(token: string, input: AdmissionInput): Promise<Admission> {
  return request<Admission>('/api/v1/admissions', {
    method: 'POST',
    body: JSON.stringify(input),
  }, token);
}

export function enrollAdmission(token: string, id: string, admissionNumber?: string): Promise<Student> {
  return request<Student>(`/api/v1/admissions/${id}/enroll`, {
    method: 'POST',
    body: JSON.stringify(admissionNumber ? { admissionNumber } : {}),
  }, token);
}

export function rejectAdmission(token: string, id: string, notes?: string): Promise<Admission> {
  return request<Admission>(`/api/v1/admissions/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify(notes ? { notes } : {}),
  }, token);
}

// --- Fees & Receipts ---
export type FeeStatus = 'PENDING' | 'PARTIAL' | 'PAID' | 'OVERDUE';

export type FeeInvoice = {
  id: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  className: string;
  invoiceNumber: string;
  feeTitle: string;
  amount: number;
  paidAmount: number;
  dueDate: string;
  status: FeeStatus;
  paymentMethod?: string;
  paidAt?: string;
  notes?: string;
};

export type CreateFeeInvoiceInput = {
  studentId: string;
  invoiceNumber: string;
  feeTitle: string;
  amount: number;
  dueDate: string;
  notes?: string;
};

export type RecordPaymentInput = {
  amount: number;
  paymentMethod: string;
  notes?: string;
};

export type FeeReceiptResponse = {
  receiptId: string;
  receiptNumber: string;
  paidAt: string;
  paymentMethod: string;
  amountPaidNow: number;
  notes?: string | null;
  invoiceId: string;
  invoiceNumber: string;
  feeTitle: string;
  totalInvoiceAmount: number;
  totalPaidToDate: number;
  balanceRemaining: number;
  invoiceStatus: FeeStatus;
  studentName: string;
  admissionNumber: string;
  className: string;
  guardianName: string;
  guardianPhone: string;
};

export function getFeeInvoices(token: string): Promise<FeeInvoice[]> {
  return request<FeeInvoice[]>('/api/v1/fees', {}, token);
}

export function createFeeInvoice(token: string, input: CreateFeeInvoiceInput): Promise<FeeInvoice> {
  return request<FeeInvoice>('/api/v1/fees', {
    method: 'POST',
    body: JSON.stringify(input),
  }, token);
}

export function recordFeePayment(
  token: string,
  id: string,
  input: RecordPaymentInput
): Promise<FeeReceiptResponse> {
  return request<FeeReceiptResponse>(`/api/v1/fees/${id}/pay`, {
    method: 'POST',
    body: JSON.stringify(input),
  }, token);
}

export function getFeeReceipts(token: string, id: string): Promise<FeeReceiptResponse[]> {
  return request<FeeReceiptResponse[]>(`/api/v1/fees/${id}/receipts`, {}, token);
}

// --- Attendance ---
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';

export type AttendanceEntry = {
  id?: string | null;
  studentId: string;
  admissionNumber: string;
  studentName: string;
  className: string;
  sectionName?: string;
  attendanceDate: string;
  status: AttendanceStatus;
  remarks?: string | null;
};

export function getAttendance(token: string, date: string): Promise<AttendanceEntry[]> {
  return request<AttendanceEntry[]>(`/api/v1/attendance?date=${encodeURIComponent(date)}`, {}, token);
}

export function saveBulkAttendance(
  token: string,
  date: string,
  records: { studentId: string; status: AttendanceStatus; remarks?: string }[]
): Promise<AttendanceEntry[]> {
  return request<AttendanceEntry[]>('/api/v1/attendance/bulk', {
    method: 'POST',
    body: JSON.stringify({ date, records }),
  }, token);
}

// --- Examinations ---
export type Exam = {
  id: string;
  name: string;
  term?: string;
  className: string;
  examDate: string;
  maxMarks: number;
  passingMarks: number;
};

export type CreateExamInput = {
  name: string;
  term?: string;
  className: string;
  examDate: string;
  maxMarks: number;
  passingMarks: number;
};

export type ExamResult = {
  id: string;
  examId: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  subject: string;
  marksObtained: number;
  maxMarks: number;
  grade: string;
  passed: boolean;
  remarks?: string;
};

export type RecordExamResultInput = {
  studentId: string;
  subject: string;
  marksObtained: number;
  remarks?: string;
};

export function getExams(token: string): Promise<Exam[]> {
  return request<Exam[]>('/api/v1/exams', {}, token);
}

export function createExam(token: string, input: CreateExamInput): Promise<Exam> {
  return request<Exam>('/api/v1/exams', {
    method: 'POST',
    body: JSON.stringify(input),
  }, token);
}

export function getExamResults(token: string, examId: string): Promise<ExamResult[]> {
  return request<ExamResult[]>(`/api/v1/exams/${examId}/results`, {}, token);
}

export function recordExamResult(
  token: string,
  examId: string,
  input: RecordExamResultInput
): Promise<ExamResult> {
  return request<ExamResult>(`/api/v1/exams/${examId}/results`, {
    method: 'POST',
    body: JSON.stringify(input),
  }, token);
}

// --- Transport ---
export type TransportRoute = {
  id: string;
  routeName: string;
  vehicleNumber: string;
  driverName: string;
  driverPhone: string;
  monthlyFee: number;
  capacity: number;
  assignedCount: number;
};

export type CreateTransportRouteInput = {
  routeName: string;
  vehicleNumber: string;
  driverName: string;
  driverPhone: string;
  monthlyFee: number;
  capacity: number;
};

export type TransportAssignment = {
  id: string;
  routeId: string;
  routeName: string;
  vehicleNumber: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  className: string;
  pickupStop: string;
  status: string;
};

export function getTransportRoutes(token: string): Promise<TransportRoute[]> {
  return request<TransportRoute[]>('/api/v1/transport/routes', {}, token);
}

export function createTransportRoute(
  token: string,
  input: CreateTransportRouteInput
): Promise<TransportRoute> {
  return request<TransportRoute>('/api/v1/transport/routes', {
    method: 'POST',
    body: JSON.stringify(input),
  }, token);
}

export function getTransportAssignments(
  token: string,
  routeId?: string
): Promise<TransportAssignment[]> {
  const query = routeId ? `?routeId=${encodeURIComponent(routeId)}` : '';
  return request<TransportAssignment[]>(`/api/v1/transport/assignments${query}`, {}, token);
}

export function assignStudentTransport(
  token: string,
  input: { routeId: string; studentId: string; pickupStop: string }
): Promise<TransportAssignment> {
  return request<TransportAssignment>('/api/v1/transport/assignments', {
    method: 'POST',
    body: JSON.stringify(input),
  }, token);
}

export function removeTransportAssignment(token: string, id: string): Promise<void> {
  return request<void>(`/api/v1/transport/assignments/${id}`, { method: 'DELETE' }, token);
}