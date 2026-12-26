import { ApiError, toApiError } from './apiError';

export { ApiError };
  const API_BASE =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_BASE ||
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? '' : 'http://localhost:7777');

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

export type PromoteStudentsInput = {
  studentIds: string[];
  targetClassName: string;
  targetSectionName?: string;
  academicYearLabel?: string;
  remarks?: string;
};

export type BulkImportResult = {
  totalRows: number;
  importedCount: number;
  skippedCount: number;
  errors: string[];
};

export type LifecycleEventDto = {
  id: string;
  eventType: string;
  fromClass: string | null;
  fromSection: string | null;
  toClass: string | null;
  toSection: string | null;
  academicYearLabel: string | null;
  remarks: string | null;
  performedBy: string | null;
  createdAt: string;
};

export type Student360Response = {
  id: string;
  admissionNumber: string;
  fullName: string;
  className: string | null;
  sectionName: string | null;
  status: string;
  totalInvoices: number;
  paidInvoices: number;
  attendanceRate: number;
  history: LifecycleEventDto[];
};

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
  subscriptionPlan?: string;
  adminFullName: string;
  adminEmail: string;
  adminPassword: string;
};

export type SchoolSummary = {
  id: string;
  name: string;
  slug: string;
  contactEmail?: string;
  contactPhone?: string;
  subscriptionPlan?: string;
  subscriptionStatus: string;
  onboardingCompleted?: boolean;
};

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const signal = options.signal ?? AbortSignal.timeout(15000);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...options, headers, signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'TimeoutError') {
      throw new ApiError('Request timed out. Please try again.', 408);
    }
    throw new ApiError(
      'Network error. Please check your connection and try again.',
      0
    );
  }

  const contentType = res.headers.get('content-type') ?? '';
  const isJson =
    contentType.includes('application/json') || contentType.includes('+json');

  if (!res.ok) {
    let payload: unknown = null;
    if (res.status !== 204) {
      payload = isJson
        ? await res.json().catch(() => null)
        : await res.text().catch(() => null);
    }
    throw toApiError(res.status, payload);
  }

  if (res.status === 204 || res.headers.get('content-length') === '0') {
    return undefined as T;
  }

  if (!isJson) {
    return (await res.text()) as unknown as T;
  }

  return (await res.json()) as T;
}

async function requestFormData<T>(
  path: string,
  formData: FormData,
  token: string
): Promise<T> {
  const signal = AbortSignal.timeout(15000);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'TimeoutError') {
      throw new ApiError('Request timed out. Please try again.', 408);
    }
    throw new ApiError(
      'Network error. Please check your connection and try again.',
      0
    );
  }

  const contentType = res.headers.get('content-type') ?? '';
  const isJson =
    contentType.includes('application/json') || contentType.includes('+json');

  if (!res.ok) {
    let payload: unknown = null;
    if (res.status !== 204) {
      payload = isJson
        ? await res.json().catch(() => null)
        : await res.text().catch(() => null);
    }
    throw toApiError(res.status, payload);
  }

  return (await res.json()) as T;
}

// --- Auth & School Onboarding ---
export function login(email: string, password: string): Promise<LoginResponse> {
  return request<LoginResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
  });
}

export function registerSchool(
  input: SchoolRegisterInput,
  token?: string
): Promise<LoginResponse> {
  return request<LoginResponse>(
    '/api/v1/auth/register-school',
    {
      method: 'POST',
      body: JSON.stringify({
        ...input,
        schoolName: input.schoolName.trim(),
        slug: input.slug.trim().toLowerCase(),
        contactEmail: input.contactEmail.trim().toLowerCase(),
        contactPhone: input.contactPhone?.trim() || undefined,
        adminFullName: input.adminFullName.trim(),
        adminEmail: input.adminEmail.trim().toLowerCase(),
      }),
    },
    token
  );
}

// --- Super Admin: Schools & Access Control ---
export function getSchools(token: string): Promise<SchoolSummary[]> {
  return request<SchoolSummary[]>('/api/v1/schools', {}, token);
}

export function updateSchoolAccess(
  token: string,
  schoolId: string,
  enabled: boolean
): Promise<SchoolSummary> {
  const params = new URLSearchParams({ enabled: String(enabled) });
  return request<SchoolSummary>(
    `/api/v1/schools/${encodeURIComponent(schoolId)}/access?${params.toString()}`,
    { method: 'PATCH' },
    token
  );
}

// --- Students ---
export function getStudents(token: string): Promise<Student[]> {
  return request<Student[]>('/api/v1/students', {}, token);
}

export function createStudent(token: string, input: StudentInput): Promise<Student> {
  return request<Student>(
    '/api/v1/students',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
}

export function updateStudent(token: string, id: string, input: StudentInput): Promise<Student> {
  return request<Student>(
    `/api/v1/students/${id}`,
    {
      method: 'PUT',
      body: JSON.stringify(input),
    },
    token
  );
}

export function deactivateStudent(token: string, id: string): Promise<void> {
  return request<void>(
    `/api/v1/students/${id}`,
    {
      method: 'DELETE',
    },
    token
  );
}

export function promoteStudents(
  token: string,
  input: PromoteStudentsInput
): Promise<{ promotedCount: number }> {
  return request<{ promotedCount: number }>(
    '/api/v1/students/promote',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
}

export function importStudentsCsv(
  token: string,
  file: File
): Promise<BulkImportResult> {
  const formData = new FormData();
  formData.append('file', file);
  return requestFormData<BulkImportResult>(
    '/api/v1/students/import-csv',
    formData,
    token
  );
}

export function getStudent360(
  token: string,
  id: string
): Promise<Student360Response> {
  return request<Student360Response>(
    `/api/v1/students/${encodeURIComponent(id)}/360`,
    {},
    token
  );
}

// --- Academic Structure ---
export function getAcademicYears(token: string): Promise<AcademicYear[]> {
  return request<AcademicYear[]>('/api/v1/academic/years', {}, token);
}

export function createAcademicYear(
  token: string,
  input: { name: string; startDate: string; endDate: string; setAsCurrent: boolean }
): Promise<AcademicYear> {
  return request<AcademicYear>(
    '/api/v1/academic/years',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
}

export function setCurrentAcademicYear(token: string, yearId: string): Promise<void> {
  return request<void>(
    `/api/v1/academic/years/${yearId}/set-current`,
    {
      method: 'PATCH',
      body: JSON.stringify({}),
    },
    token
  );
}

export function getClasses(token: string, academicYearId: string): Promise<SchoolClass[]> {
  const params = new URLSearchParams({ academicYearId });
  return request<SchoolClass[]>(`/api/v1/academic/classes?${params.toString()}`, {}, token);
}

export function createClass(
  token: string,
  input: { academicYearId: string; name: string; code: string | null; sortOrder: number }
): Promise<SchoolClass> {
  return request<SchoolClass>(
    '/api/v1/academic/classes',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
}

export function getSections(token: string, classId: string): Promise<ClassSection[]> {
  const params = new URLSearchParams({ classId });
  return request<ClassSection[]>(`/api/v1/academic/sections?${params.toString()}`, {}, token);
}

export function createSection(
  token: string,
  input: { classId: string; name: string; roomNumber: string | null; capacity: number }
): Promise<ClassSection> {
  return request<ClassSection>(
    '/api/v1/academic/sections',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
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
  return request<Admission>(
    '/api/v1/admissions',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
}

export function enrollAdmission(token: string, id: string, admissionNumber?: string): Promise<Student> {
  return request<Student>(
    `/api/v1/admissions/${id}/enroll`,
    {
      method: 'POST',
      body: JSON.stringify(admissionNumber ? { admissionNumber } : {}),
    },
    token
  );
}

export function rejectAdmission(token: string, id: string, notes?: string): Promise<Admission> {
  return request<Admission>(
    `/api/v1/admissions/${id}/reject`,
    {
      method: 'POST',
      body: JSON.stringify(notes ? { notes } : {}),
    },
    token
  );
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
  return request<FeeInvoice>(
    '/api/v1/fees',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
}

export function recordFeePayment(
  token: string,
  id: string,
  input: RecordPaymentInput
): Promise<FeeReceiptResponse> {
  return request<FeeReceiptResponse>(
    `/api/v1/fees/${id}/pay`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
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
  return request<AttendanceEntry[]>(
    '/api/v1/attendance/bulk',
    {
      method: 'POST',
      body: JSON.stringify({ date, records }),
    },
    token
  );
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
  return request<Exam>(
    '/api/v1/exams',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
}

export function getExamResults(token: string, examId: string): Promise<ExamResult[]> {
  return request<ExamResult[]>(`/api/v1/exams/${examId}/results`, {}, token);
}

export function recordExamResult(
  token: string,
  examId: string,
  input: RecordExamResultInput
): Promise<ExamResult> {
  return request<ExamResult>(
    `/api/v1/exams/${examId}/results`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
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
  return request<TransportRoute>(
    '/api/v1/transport/routes',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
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
  return request<TransportAssignment>(
    '/api/v1/transport/assignments',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
}

export function removeTransportAssignment(token: string, id: string): Promise<void> {
  return request<void>(`/api/v1/transport/assignments/${id}`, { method: 'DELETE' }, token);
}

// --- Student ID Cards & Photo ---
export type StudentIdCardResponse = {
  studentId: string;
  tenantId: string;
  schoolName: string;
  admissionNumber: string;
  fullName: string;
  dateOfBirth?: string | null;
  gender?: string | null;
  className?: string | null;
  sectionName?: string | null;
  guardianName?: string | null;
  guardianPhone?: string | null;
  address?: string | null;
  status: string;
  verificationCode: string;
  issuedAt: string;
  hasPhoto?: boolean;
};

export function getStudentIdCard(
  token: string,
  id: string
): Promise<StudentIdCardResponse> {
  return request<StudentIdCardResponse>(
    `/api/v1/students/${encodeURIComponent(id)}/id-card`,
    {},
    token
  );
}

export async function downloadStudentIdCardSvg(
  token: string,
  id: string,
  admissionNumber: string
): Promise<void> {
  const res = await fetch(
    `${API_BASE}/api/v1/students/${encodeURIComponent(id)}/id-card.svg`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (!res.ok) {
    const contentType = res.headers.get('content-type') ?? '';
    const isJson =
      contentType.includes('application/json') || contentType.includes('+json');
    const payload =
      res.status !== 204
        ? isJson
          ? await res.json().catch(() => null)
          : await res.text().catch(() => null)
        : null;
    throw toApiError(res.status, payload);
  }

  const svgText = await res.text();
  const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `id-card-${admissionNumber}.svg`;
  a.click();
  URL.revokeObjectURL(url);
}

export function uploadStudentPhoto(token: string, id: string, file: File): Promise<void> {
  const formData = new FormData();
  formData.append('file', file);
  return requestFormData<void>(
    `/api/v1/students/${encodeURIComponent(id)}/photo`,
    formData,
    token
  );
}

export async function fetchStudentPhotoObjectUrl(token: string, id: string): Promise<string> {
  const res = await fetch(`${API_BASE}/api/v1/students/${encodeURIComponent(id)}/photo`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw toApiError(res.status, await res.text().catch(() => null));
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

// --- Certificates ---
export type CertificateType =
  | 'EXAM_COMPLETION'
  | 'FEE_CLEARANCE'
  | 'TRANSFER_TC'
  | 'BONAFIDE';

export type CertificateVerificationResponse = {
  certificateNumber: string;
  certificateType: CertificateType;
  studentName: string;
  admissionNumber: string;
  academicYear: string;
  issuedAt: string;
  revokedAt?: string | null;
  valid: boolean;
};

export type CertificateResponse = {
  id: string;
  tenantId: string;
  schoolName: string;
  schoolSlug?: string | null;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  className: string;
  guardianName: string;
  certificateType: CertificateType;
  certificateNumber: string;
  verificationCode: string;
  academicYear?: string | null;
  title: string;
  purpose?: string | null;
  remarks?: string | null;
  courseOrExamTitle?: string | null;
  gradeOrPercentage?: string | null;
  resultStatus?: string | null;
  feeSnapshotPending?: number | null;
  issuedAt: string;
  issuedBy?: string | null;
  revoked: boolean;
};

export type IssueExamCompletionRequest = {
  studentId: string;
  academicYear?: string;
  courseOrExamTitle?: string;
  gradeOrPercentage?: string;
  resultStatus?: string;
  purpose?: string;
  remarks?: string;
};

export type IssueFeeClearanceRequest = {
  studentId: string;
  academicYear?: string;
  purpose?: string;
  remarks?: string;
  forceOverride?: boolean;
};

export type IssueTransferTcRequest = {
  studentId: string;
  academicYear: string;
  forceOverride: boolean;
  reasonForLeaving?: string;
  conduct?: string;
  lastAttendanceDate?: string;
  promotedToClass?: string;
  remarks?: string;
};

export type IssueBonafideRequest = {
  studentId: string;
  academicYear: string;
  purpose?: string;
  remarks?: string;
};

export const certificateApi = {
  list: (token: string, studentId?: string) =>
    request<CertificateResponse[]>(
      `/api/v1/certificates${studentId ? `?studentId=${encodeURIComponent(studentId)}` : ''}`,
      { method: 'GET' },
      token
    ),
  issueExamCompletion: (token: string, body: IssueExamCompletionRequest) =>
    request<CertificateResponse>(
      '/api/v1/certificates/exam-completion',
      { method: 'POST', body: JSON.stringify(body) },
      token
    ),
  issueFeeClearance: (token: string, body: IssueFeeClearanceRequest) =>
    request<CertificateResponse>(
      '/api/v1/certificates/fee-clearance',
      { method: 'POST', body: JSON.stringify(body) },
      token
    ),
  issueTransferTc: (token: string, body: IssueTransferTcRequest) =>
    request<CertificateResponse>(
      '/api/v1/certificates/transfer-tc',
      { method: 'POST', body: JSON.stringify(body) },
      token
    ),
  issueBonafide: (token: string, body: IssueBonafideRequest) =>
    request<CertificateResponse>(
      '/api/v1/certificates/bonafide',
      { method: 'POST', body: JSON.stringify(body) },
      token
    ),
  revoke: (token: string, id: string, reason?: string) =>
    request<CertificateResponse>(
      `/api/v1/certificates/${id}/revoke${reason ? `?reason=${encodeURIComponent(reason)}` : ''}`,
      { method: 'POST' },
      token
    ),
  verifyCode: (code: string) =>
    request<CertificateVerificationResponse>(
      `/api/v1/certificates/verify/${encodeURIComponent(code.trim())}`,
      { method: 'GET' }
    ),
};

// --- Teachers ---
export type Teacher = {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  qualification?: string | null;
  subjects?: string | null;
  assignedClass?: string | null;
  status: string;
};

export type TeacherInput = Omit<Teacher, 'id' | 'status'>;

export const teacherApi = {
  list: (token: string) => request<Teacher[]>('/api/v1/teachers', { method: 'GET' }, token),
  create: (token: string, body: TeacherInput) =>
    request<Teacher>('/api/v1/teachers', { method: 'POST', body: JSON.stringify(body) }, token),
  update: (token: string, id: string, body: TeacherInput) =>
    request<Teacher>(`/api/v1/teachers/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  deactivate: (token: string, id: string) =>
    request<void>(`/api/v1/teachers/${id}`, { method: 'DELETE' }, token),
};

// --- Parents & Linking ---
export type LinkedStudent = {
  id: string;
  admissionNumber: string;
  fullName: string;
  className?: string | null;
  sectionName?: string | null;
};

export type Parent = {
  id: string;
  fullName: string;
  relationship: string;
  email?: string | null;
  phone: string;
  occupation?: string | null;
  address?: string | null;
  status: string;
};

export type ParentInput = Omit<Parent, 'id' | 'status'>;

export const parentApi = {
  list: (token: string) =>
    request<Parent[]>('/api/v1/parents', { method: 'GET' }, token),
  create: (token: string, body: ParentInput) =>
    request<Parent>('/api/v1/parents', { method: 'POST', body: JSON.stringify(body) }, token),
  update: (token: string, id: string, body: ParentInput) =>
    request<Parent>(`/api/v1/parents/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  deactivate: (token: string, id: string) =>
    request<void>(`/api/v1/parents/${id}`, { method: 'DELETE' }, token),
  listStudents: (token: string, parentId: string) =>
    request<LinkedStudent[]>(`/api/v1/parents/${parentId}/students`, { method: 'GET' }, token),
  linkStudent: (token: string, parentId: string, studentId: string) =>
    request<void>(
      `/api/v1/parents/${parentId}/students`,
      { method: 'POST', body: JSON.stringify({ studentId }) },
      token
    ),
  unlinkStudent: (token: string, parentId: string, studentId: string) =>
    request<void>(
      `/api/v1/parents/${parentId}/students/${studentId}`,
      { method: 'DELETE' },
      token
    ),
};