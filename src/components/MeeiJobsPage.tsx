import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  MapPin,
  Plus,
  Search,
  Send,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CreatorTheme,
  JobApplicationRecord,
  JobApplicationStatus,
  JobPostingRecord,
  JobType,
  JobWorkLocation,
} from '../types/creator';
import {
  deleteJobPostingByAdmin,
  fetchPrivateJobResume,
  getMeeiPublicId,
  saveJobPostingByAdmin,
  submitJobApplication,
  updateJobApplicationStatusByAdmin,
  withdrawJobApplication,
} from '../firebase';

interface MeeiJobsPageProps {
  theme: CreatorTheme;
  user: User | null;
  profileName: string;
  meeiPublicId?: string;
  isMainAdmin: boolean;
  initialAdminMode?: boolean;
  publishedJobs: JobPostingRecord[];
  allAdminJobs: JobPostingRecord[];
  userApplications: JobApplicationRecord[];
  allAdminApplications: JobApplicationRecord[];
  onBack: () => void;
  onShowToast: (msg: string) => void;
}

const APPLICATION_STATUS_OPTIONS: JobApplicationStatus[] = [
  'Submitted',
  'Under Review',
  'Shortlisted',
  'Interview Scheduled',
  'Selected',
  'Rejected',
];

export const MeeiJobsPage: React.FC<MeeiJobsPageProps> = ({
  theme,
  user,
  profileName,
  meeiPublicId,
  isMainAdmin,
  initialAdminMode = false,
  publishedJobs,
  allAdminJobs,
  userApplications,
  allAdminApplications,
  onBack,
  onShowToast,
}) => {
  const [viewMode, setViewMode] = useState<'user' | 'admin'>(
    isMainAdmin && initialAdminMode ? 'admin' : 'user'
  );
  const [userTab, setUserTab] = useState<'listings' | 'applications'>('listings');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Open' | 'Closed'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedJob, setSelectedJob] = useState<JobPostingRecord | null>(null);
  const [applyOpen, setApplyOpen] = useState(false);

  // Application form fields (12 required fields + optional portfolio)
  const resolvedPublicId = meeiPublicId || (user?.uid ? getMeeiPublicId(user.uid) : 'MEEI-100001');
  const [fullName, setFullName] = useState(profileName || user?.displayName || '');
  const [meeiUsername, setMeeiUsername] = useState(profileName || user?.displayName || '');
  const [appMeeiId, setAppMeeiId] = useState(resolvedPublicId);
  const [email, setEmail] = useState(user?.email || '');
  const [mobileNumber, setMobileNumber] = useState('');
  const [country, setCountry] = useState('India');
  const [city, setCity] = useState('');
  const [skills, setSkills] = useState('');
  const [workExperience, setWorkExperience] = useState('');
  const [education, setEducation] = useState('');
  const [resumeFileName, setResumeFileName] = useState('');
  const [resumeSizeBytes, setResumeSizeBytes] = useState(0);
  const [resumePdfBase64, setResumePdfBase64] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [submittingApp, setSubmittingApp] = useState(false);
  const [resubmitAppId, setResubmitAppId] = useState<string | undefined>(undefined);

  // Main Admin Job editor state
  const [adminSubTab, setAdminSubTab] = useState<'jobs' | 'applicants'>('jobs');
  const [jobFormOpen, setJobFormOpen] = useState(false);
  const [editingJobId, setEditingJobId] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [department, setDepartment] = useState('Engineering');
  const [jobDesc, setJobDesc] = useState('');
  const [responsibilities, setResponsibilities] = useState('');
  const [requiredSkills, setRequiredSkills] = useState('');
  const [experience, setExperience] = useState('2+ years');
  const [jobType, setJobType] = useState<JobType>('Full-time');
  const [workLocation, setWorkLocation] = useState<JobWorkLocation>('Remote');
  const [salaryRange, setSalaryRange] = useState('');
  const [deadlineIso, setDeadlineIso] = useState('2027-03-31');
  const [jobStatus, setJobStatus] = useState<'Open' | 'Closed'>('Open');
  const [jobPublished, setJobPublished] = useState(true);
  const [savingJob, setSavingJob] = useState(false);

  const [adminAppFilterJob, setAdminAppFilterJob] = useState('ALL');
  const [adminAppDrafts, setAdminAppDrafts] = useState<
    Record<
      string,
      { status: JobApplicationStatus; notes: string; allowResubmission: boolean }
    >
  >({});

  const visibleJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publishedJobs.filter((j) => {
      if (statusFilter !== 'All' && j.status !== statusFilter) return false;
      if (!q) return true;
      return (
        j.title.toLowerCase().includes(q) ||
        j.department.toLowerCase().includes(q) ||
        j.requiredSkills.toLowerCase().includes(q)
      );
    });
  }, [publishedJobs, statusFilter, searchQuery]);

  const handleResumeUpload = async (file: File) => {
    const isPdfMime = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdfMime) {
      onShowToast('Only PDF files (.pdf) are accepted for Resumes/CVs.');
      return;
    }
    if (file.size > 600 * 1024) {
      onShowToast('PDF file must be 600 KB or smaller.');
      return;
    }
    const buf = await file.slice(0, 5).arrayBuffer();
    const header = new TextDecoder().decode(buf);
    if (!header.startsWith('%PDF-')) {
      onShowToast('Invalid PDF document signature.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setResumeFileName(file.name);
      setResumeSizeBytes(file.size);
      setResumePdfBase64(base64);
      onShowToast(`Attached PDF: ${file.name} (${Math.round(file.size / 1024)} KB)`);
    };
    reader.readAsDataURL(file);
  };

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedJob) {
      onShowToast('Please sign in to apply for MEEi Jobs.');
      return;
    }
    if (selectedJob.status === 'Closed') {
      onShowToast('This job posting is currently closed.');
      return;
    }
    if (
      !fullName.trim() ||
      !meeiUsername.trim() ||
      !appMeeiId.trim() ||
      !email.trim() ||
      !mobileNumber.trim() ||
      !country.trim() ||
      !city.trim() ||
      !skills.trim() ||
      !workExperience.trim() ||
      !education.trim() ||
      !coverLetter.trim() ||
      !resumePdfBase64
    ) {
      onShowToast('Please complete all required application fields and attach a PDF Resume.');
      return;
    }

    setSubmittingApp(true);
    try {
      await submitJobApplication({
        user,
        job: selectedJob,
        fullName,
        meeiUsername,
        meeiPublicId: appMeeiId,
        email,
        mobileNumber,
        country,
        city,
        skills,
        workExperience,
        education,
        resumeFileName,
        resumeSizeBytes,
        resumePdfBase64,
        portfolioUrl,
        coverLetter,
        existingAppId: resubmitAppId,
      });
      setApplyOpen(false);
      setResubmitAppId(undefined);
      setUserTab('applications');
      onShowToast('Application submitted! Track status under My Applications.');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to submit application.');
    } finally {
      setSubmittingApp(false);
    }
  };

  const openJobEditor = (job?: JobPostingRecord) => {
    if (job) {
      setEditingJobId(job.jobId);
      setJobTitle(job.title);
      setDepartment(job.department);
      setJobDesc(job.description);
      setResponsibilities(job.responsibilities);
      setRequiredSkills(job.requiredSkills);
      setExperience(job.experience);
      setJobType(job.jobType);
      setWorkLocation(job.workLocation);
      setSalaryRange(job.salaryRange);
      setDeadlineIso(job.deadlineIso);
      setJobStatus(job.status);
      setJobPublished(job.published);
    } else {
      setEditingJobId('');
      setJobTitle('');
      setDepartment('Engineering');
      setJobDesc('');
      setResponsibilities('');
      setRequiredSkills('');
      setExperience('2+ years');
      setJobType('Full-time');
      setWorkLocation('Remote');
      setSalaryRange('');
      setDeadlineIso('2027-03-31');
      setJobStatus('Open');
      setJobPublished(true);
    }
    setJobFormOpen(true);
  };

  const handleSaveAdminJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isMainAdmin) return;
    if (!jobTitle.trim() || !jobDesc.trim()) {
      onShowToast('Job Title and Description are required.');
      return;
    }
    setSavingJob(true);
    try {
      await saveJobPostingByAdmin({
        adminUser: user,
        job: {
          jobId: editingJobId,
          title: jobTitle,
          department,
          description: jobDesc,
          responsibilities,
          requiredSkills,
          experience,
          jobType,
          workLocation,
          salaryRange,
          deadlineIso,
          status: jobStatus,
          published: jobPublished,
        },
      });
      setJobFormOpen(false);
      onShowToast(editingJobId ? 'Job posting updated.' : 'New MEEi Job published.');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to save job.');
    } finally {
      setSavingJob(false);
    }
  };

  const handleDownloadResume = async (app: JobApplicationRecord) => {
    try {
      const res = await fetchPrivateJobResume(app.appId);
      if (!res || !res.pdfBase64) {
        onShowToast('Resume PDF unavailable.');
        return;
      }
      const bytes = Uint8Array.from(atob(res.pdfBase64), (c) => c.charCodeAt(0));
      const blob = new Blob([bytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.fileName || `${app.fullName || 'candidate'}_resume.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      onShowToast(`Downloaded ${res.fileName}`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Permission denied for resume.');
    }
  };

  const existingAppForSelectedJob = selectedJob
    ? userApplications.find((a) => a.jobId === selectedJob.jobId)
    : undefined;
  const canApplySelectedJob =
    selectedJob?.status === 'Open' &&
    (!existingAppForSelectedJob ||
      existingAppForSelectedJob.status === 'Withdrawn' ||
      existingAppForSelectedJob.allowResubmission);

  return (
    <div
      className="flex flex-col h-full overflow-hidden"
      style={{ backgroundColor: theme.canvasBg, color: theme.textPrimary }}
    >
      {/* Header */}
      <div
        style={{ borderColor: theme.borderSubtle, backgroundColor: theme.cardBg }}
        className="px-3.5 pt-10 pb-3 border-b flex items-center gap-2.5 shrink-0"
      >
        <button
          type="button"
          onClick={() => {
            if (applyOpen) {
              setApplyOpen(false);
            } else if (selectedJob) {
              setSelectedJob(null);
            } else {
              onBack();
            }
          }}
          style={{ backgroundColor: theme.elevBg, color: theme.textPrimary }}
          className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
          aria-label="Back"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-extrabold truncate">MEEi Jobs</h2>
          <p className="text-[11px] truncate" style={{ color: theme.textMuted }}>
            Official Career Portal &amp; Application Tracking
          </p>
        </div>
        {isMainAdmin && (
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === 'admin' ? 'user' : 'admin'))}
            className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-400 text-[10px] font-black flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Shield className="w-3 h-3" />
            <span>{viewMode === 'admin' ? 'User View' : 'Admin Jobs'}</span>
          </button>
        )}
      </div>

      {/* MAIN ADMIN JOB MANAGEMENT PANEL */}
      {isMainAdmin && viewMode === 'admin' ? (
        <div className="flex-1 overflow-y-auto no-scrollbar p-3.5 space-y-3 pb-10">
          <div
            style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
            className="grid grid-cols-2 gap-1 p-1 rounded-xl border"
          >
            <button
              type="button"
              onClick={() => setAdminSubTab('jobs')}
              style={{
                backgroundColor: adminSubTab === 'jobs' ? theme.elevBg : 'transparent',
                color: adminSubTab === 'jobs' ? theme.textPrimary : theme.textMuted,
              }}
              className="py-2 rounded-lg text-xs font-extrabold cursor-pointer"
            >
              Job Postings ({allAdminJobs.length})
            </button>
            <button
              type="button"
              onClick={() => setAdminSubTab('applicants')}
              style={{
                backgroundColor: adminSubTab === 'applicants' ? theme.elevBg : 'transparent',
                color: adminSubTab === 'applicants' ? theme.textPrimary : theme.textMuted,
              }}
              className="py-2 rounded-lg text-xs font-extrabold cursor-pointer"
            >
              Applicants ({allAdminApplications.length})
            </button>
          </div>

          {adminSubTab === 'jobs' && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => openJobEditor()}
                className="w-full min-h-[42px] rounded-xl golden-shine-btn text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Create New Job Posting</span>
              </button>

              {jobFormOpen && (
                <form
                  onSubmit={handleSaveAdminJob}
                  style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
                  className="rounded-2xl border p-3.5 space-y-2.5"
                >
                  <p className="text-xs font-extrabold">
                    {editingJobId ? 'Edit Job Posting' : 'New MEEi Career Opening'}
                  </p>
                  <input
                    type="text"
                    required
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="Job Title (e.g. Senior React Engineer)"
                    style={{
                      backgroundColor: theme.elevBg,
                      borderColor: theme.borderSubtle,
                      color: theme.textPrimary,
                    }}
                    className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      placeholder="Department"
                      style={{
                        backgroundColor: theme.elevBg,
                        borderColor: theme.borderSubtle,
                        color: theme.textPrimary,
                      }}
                      className="rounded-xl border px-3 py-2 text-xs outline-none"
                    />
                    <input
                      type="text"
                      value={salaryRange}
                      onChange={(e) => setSalaryRange(e.target.value)}
                      placeholder="Salary Range (Optional)"
                      style={{
                        backgroundColor: theme.elevBg,
                        borderColor: theme.borderSubtle,
                        color: theme.textPrimary,
                      }}
                      className="rounded-xl border px-3 py-2 text-xs outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={jobType}
                      onChange={(e) => setJobType(e.target.value as JobType)}
                      style={{
                        backgroundColor: theme.elevBg,
                        borderColor: theme.borderSubtle,
                        color: theme.textPrimary,
                      }}
                      className="rounded-xl border px-2.5 py-2 text-xs outline-none"
                    >
                      <option value="Full-time">Full-time</option>
                      <option value="Part-time">Part-time</option>
                      <option value="Contract">Contract</option>
                      <option value="Internship">Internship</option>
                    </select>
                    <select
                      value={workLocation}
                      onChange={(e) => setWorkLocation(e.target.value as JobWorkLocation)}
                      style={{
                        backgroundColor: theme.elevBg,
                        borderColor: theme.borderSubtle,
                        color: theme.textPrimary,
                      }}
                      className="rounded-xl border px-2.5 py-2 text-xs outline-none"
                    >
                      <option value="Remote">Remote</option>
                      <option value="On-site">On-site</option>
                      <option value="Hybrid">Hybrid</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={experience}
                      onChange={(e) => setExperience(e.target.value)}
                      placeholder="Experience (e.g. 2+ years)"
                      style={{
                        backgroundColor: theme.elevBg,
                        borderColor: theme.borderSubtle,
                        color: theme.textPrimary,
                      }}
                      className="rounded-xl border px-3 py-2 text-xs outline-none"
                    />
                    <input
                      type="date"
                      value={deadlineIso}
                      onChange={(e) => setDeadlineIso(e.target.value)}
                      style={{
                        backgroundColor: theme.elevBg,
                        borderColor: theme.borderSubtle,
                        color: theme.textPrimary,
                      }}
                      className="rounded-xl border px-2.5 py-2 text-xs outline-none"
                    />
                  </div>
                  <textarea
                    rows={2}
                    required
                    value={jobDesc}
                    onChange={(e) => setJobDesc(e.target.value)}
                    placeholder="Role Description..."
                    style={{
                      backgroundColor: theme.elevBg,
                      borderColor: theme.borderSubtle,
                      color: theme.textPrimary,
                    }}
                    className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                  />
                  <textarea
                    rows={2}
                    required
                    value={responsibilities}
                    onChange={(e) => setResponsibilities(e.target.value)}
                    placeholder="Key Responsibilities..."
                    style={{
                      backgroundColor: theme.elevBg,
                      borderColor: theme.borderSubtle,
                      color: theme.textPrimary,
                    }}
                    className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={requiredSkills}
                    onChange={(e) => setRequiredSkills(e.target.value)}
                    placeholder="Required Skills (comma separated)"
                    style={{
                      backgroundColor: theme.elevBg,
                      borderColor: theme.borderSubtle,
                      color: theme.textPrimary,
                    }}
                    className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                  />
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={jobPublished}
                        onChange={(e) => setJobPublished(e.target.checked)}
                      />
                      <span>Published</span>
                    </label>
                    <select
                      value={jobStatus}
                      onChange={(e) => setJobStatus(e.target.value as 'Open' | 'Closed')}
                      style={{
                        backgroundColor: theme.elevBg,
                        borderColor: theme.borderSubtle,
                        color: theme.textPrimary,
                      }}
                      className="rounded-lg border px-2.5 py-1 text-xs outline-none"
                    >
                      <option value="Open">Status: Open</option>
                      <option value="Closed">Status: Closed</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setJobFormOpen(false)}
                      style={{ backgroundColor: theme.elevBg, color: theme.textPrimary }}
                      className="px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingJob}
                      className="flex-1 py-2 rounded-xl golden-shine-btn text-xs font-extrabold cursor-pointer"
                    >
                      {savingJob ? 'Saving...' : 'Save Job Posting'}
                    </button>
                  </div>
                </form>
              )}

              {allAdminJobs.map((j) => (
                <div
                  key={j.jobId}
                  style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
                  className="rounded-2xl border p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold truncate">{j.title}</p>
                      <p className="text-[11px]" style={{ color: theme.textMuted }}>
                        {j.department} · {j.jobType} · {j.workLocation}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-black ${
                          j.published
                            ? 'bg-emerald-500/20 text-emerald-500'
                            : 'bg-stone-500/20 text-stone-400'
                        }`}
                      >
                        {j.published ? 'PUBLISHED' : 'DRAFT'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-black ${
                          j.status === 'Open'
                            ? 'bg-[#F4C96B]/20 text-[#F6D365]'
                            : 'bg-rose-500/20 text-rose-500'
                        }`}
                      >
                        {j.status}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => openJobEditor(j)}
                      style={{ backgroundColor: theme.elevBg, color: theme.textPrimary }}
                      className="px-2.5 py-1 rounded-lg text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!user) return;
                        await saveJobPostingByAdmin({
                          adminUser: user,
                          job: { ...j, published: !j.published },
                        });
                        onShowToast(!j.published ? 'Job published' : 'Job unpublished');
                      }}
                      style={{ backgroundColor: theme.elevBg, color: theme.accentColor }}
                      className="px-2.5 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer"
                    >
                      {j.published ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!user) return;
                        await saveJobPostingByAdmin({
                          adminUser: user,
                          job: { ...j, status: j.status === 'Open' ? 'Closed' : 'Open' },
                        });
                        onShowToast('Job status toggled');
                      }}
                      style={{ backgroundColor: theme.elevBg, color: theme.textPrimary }}
                      className="px-2.5 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer"
                    >
                      {j.status === 'Open' ? 'Close Job' : 'Reopen Job'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!user) return;
                        await deleteJobPostingByAdmin({ adminUser: user, jobId: j.jobId });
                        onShowToast('Job posting deleted');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-500 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer ml-auto"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {adminSubTab === 'applicants' && (
            <div className="space-y-3">
              <select
                value={adminAppFilterJob}
                onChange={(e) => setAdminAppFilterJob(e.target.value)}
                style={{
                  backgroundColor: theme.cardBg,
                  borderColor: theme.borderSubtle,
                  color: theme.textPrimary,
                }}
                className="w-full rounded-xl border px-3 py-2 text-xs font-bold outline-none"
              >
                <option value="ALL">All Jobs ({allAdminApplications.length})</option>
                {allAdminJobs.map((j) => (
                  <option key={j.jobId} value={j.jobId}>
                    {j.title}
                  </option>
                ))}
              </select>

              {allAdminApplications
                .filter((a) => adminAppFilterJob === 'ALL' || a.jobId === adminAppFilterJob)
                .map((app) => {
                  const draft = adminAppDrafts[app.appId] || {
                    status: app.status,
                    notes: app.adminNotes || '',
                    allowResubmission: app.allowResubmission,
                  };
                  return (
                    <div
                      key={app.appId}
                      style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
                      className="rounded-2xl border p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold truncate">
                            {app.fullName} · {app.meeiPublicId}
                          </p>
                          <p className="text-[11px] font-semibold" style={{ color: theme.accentColor }}>
                            {app.jobTitle}
                          </p>
                          <p className="text-[10.5px]" style={{ color: theme.textMuted }}>
                            {app.email} · {app.mobileNumber} · {app.city}, {app.country}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 text-[9.5px] font-black shrink-0">
                          {app.status}
                        </span>
                      </div>

                      <div
                        style={{ backgroundColor: theme.elevBg }}
                        className="rounded-xl p-2.5 text-[11px] space-y-1"
                      >
                        <p>
                          <strong>Skills:</strong> {app.skills}
                        </p>
                        <p>
                          <strong>Experience:</strong> {app.workExperience}
                        </p>
                        <p>
                          <strong>Education:</strong> {app.education}
                        </p>
                        {app.portfolioUrl && (
                          <p className="truncate">
                            <strong>Portfolio:</strong> {app.portfolioUrl}
                          </p>
                        )}
                        <p>
                          <strong>Cover Letter:</strong> {app.coverLetter}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDownloadResume(app)}
                        style={{ backgroundColor: theme.elevBg, color: theme.accentColor, borderColor: theme.borderSubtle }}
                        className="w-full py-2 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>
                          Download PDF Resume ({app.resumeFileName} ·{' '}
                          {Math.max(1, Math.round(app.resumeSizeBytes / 1024))} KB)
                        </span>
                      </button>

                      <div className="space-y-2 pt-1 border-t" style={{ borderColor: theme.borderSubtle }}>
                        <div className="flex items-center gap-2">
                          <select
                            value={draft.status}
                            onChange={(e) =>
                              setAdminAppDrafts((prev) => ({
                                ...prev,
                                [app.appId]: {
                                  ...draft,
                                  status: e.target.value as JobApplicationStatus,
                                },
                              }))
                            }
                            style={{
                              backgroundColor: theme.elevBg,
                              borderColor: theme.borderSubtle,
                              color: theme.textPrimary,
                            }}
                            className="flex-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold outline-none"
                          >
                            {APPLICATION_STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <label className="text-[10.5px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={draft.allowResubmission}
                              onChange={(e) =>
                                setAdminAppDrafts((prev) => ({
                                  ...prev,
                                  [app.appId]: {
                                    ...draft,
                                    allowResubmission: e.target.checked,
                                  },
                                }))
                              }
                            />
                            <span>Allow Resubmit</span>
                          </label>
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={draft.notes}
                            onChange={(e) =>
                              setAdminAppDrafts((prev) => ({
                                ...prev,
                                [app.appId]: { ...draft, notes: e.target.value },
                              }))
                            }
                            placeholder="Status note / interview schedule..."
                            style={{
                              backgroundColor: theme.elevBg,
                              borderColor: theme.borderSubtle,
                              color: theme.textPrimary,
                            }}
                            className="flex-1 rounded-xl border px-2.5 py-1.5 text-xs outline-none"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              if (!user) return;
                              await updateJobApplicationStatusByAdmin({
                                adminUser: user,
                                application: app,
                                nextStatus: draft.status,
                                adminNotes: draft.notes,
                                allowResubmission: draft.allowResubmission,
                              });
                              onShowToast('Applicant status updated & notified.');
                            }}
                            className="px-3 py-1.5 rounded-xl golden-shine-btn text-[11px] font-extrabold cursor-pointer shrink-0"
                          >
                            Save &amp; Notify
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      ) : selectedJob && applyOpen ? (
        /* 12-FIELD JOB APPLICATION FORM */
        <form
          onSubmit={handleApplySubmit}
          className="flex-1 overflow-y-auto no-scrollbar p-3.5 space-y-2.5 pb-10"
        >
          <div
            style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
            className="rounded-2xl border p-3"
          >
            <p className="text-[10px] font-black uppercase" style={{ color: theme.accentColor }}>
              Applying For
            </p>
            <p className="text-sm font-extrabold">{selectedJob.title}</p>
            <p className="text-[11px]" style={{ color: theme.textMuted }}>
              {selectedJob.department} · {selectedJob.workLocation}
            </p>
          </div>

          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="1. Full Name *"
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.borderSubtle,
              color: theme.textPrimary,
            }}
            className="w-full rounded-xl border px-3 py-2.5 text-xs outline-none"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              value={meeiUsername}
              onChange={(e) => setMeeiUsername(e.target.value)}
              placeholder="2. MEEi Username *"
              style={{
                backgroundColor: theme.cardBg,
                borderColor: theme.borderSubtle,
                color: theme.textPrimary,
              }}
              className="rounded-xl border px-3 py-2.5 text-xs outline-none"
            />
            <input
              type="text"
              required
              value={appMeeiId}
              onChange={(e) => setAppMeeiId(e.target.value)}
              placeholder="3. MEEi User ID *"
              style={{
                backgroundColor: theme.cardBg,
                borderColor: theme.borderSubtle,
                color: theme.textPrimary,
              }}
              className="rounded-xl border px-3 py-2.5 text-xs font-mono outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="4. Email Address *"
              style={{
                backgroundColor: theme.cardBg,
                borderColor: theme.borderSubtle,
                color: theme.textPrimary,
              }}
              className="rounded-xl border px-3 py-2.5 text-xs outline-none"
            />
            <input
              type="tel"
              required
              value={mobileNumber}
              onChange={(e) => setMobileNumber(e.target.value)}
              placeholder="5. Mobile Number *"
              style={{
                backgroundColor: theme.cardBg,
                borderColor: theme.borderSubtle,
                color: theme.textPrimary,
              }}
              className="rounded-xl border px-3 py-2.5 text-xs outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="6. Country *"
              style={{
                backgroundColor: theme.cardBg,
                borderColor: theme.borderSubtle,
                color: theme.textPrimary,
              }}
              className="rounded-xl border px-3 py-2.5 text-xs outline-none"
            />
            <input
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="7. City *"
              style={{
                backgroundColor: theme.cardBg,
                borderColor: theme.borderSubtle,
                color: theme.textPrimary,
              }}
              className="rounded-xl border px-3 py-2.5 text-xs outline-none"
            />
          </div>
          <input
            type="text"
            readOnly
            value={selectedJob.title}
            style={{
              backgroundColor: theme.elevBg,
              borderColor: theme.borderSubtle,
              color: theme.textSecondary,
            }}
            className="w-full rounded-xl border px-3 py-2.5 text-xs font-bold outline-none"
            title="8. Job Applied For"
          />
          <input
            type="text"
            required
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
            placeholder="9. Skills (e.g. TypeScript, UI Design, Moderation) *"
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.borderSubtle,
              color: theme.textPrimary,
            }}
            className="w-full rounded-xl border px-3 py-2.5 text-xs outline-none"
          />
          <textarea
            rows={2}
            required
            value={workExperience}
            onChange={(e) => setWorkExperience(e.target.value)}
            placeholder="10. Work Experience summary *"
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.borderSubtle,
              color: theme.textPrimary,
            }}
            className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
          />
          <input
            type="text"
            required
            value={education}
            onChange={(e) => setEducation(e.target.value)}
            placeholder="11. Education (Degree & Institution) *"
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.borderSubtle,
              color: theme.textPrimary,
            }}
            className="w-full rounded-xl border px-3 py-2.5 text-xs outline-none"
          />

          <label
            style={{
              backgroundColor: theme.cardBg,
              borderColor: resumePdfBase64 ? '#10B981' : theme.borderSubtle,
            }}
            className="flex items-center justify-between gap-2 rounded-xl border p-3 cursor-pointer"
          >
            <div className="min-w-0 flex items-center gap-2">
              <Upload className="w-4 h-4 shrink-0" style={{ color: theme.accentColor }} />
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">
                  {resumeFileName || '12. Upload Resume / CV (PDF only, max 600KB) *'}
                </p>
                <p className="text-[10px]" style={{ color: theme.textMuted }}>
                  Stored in private vault — readable only by you &amp; Main Admin
                </p>
              </div>
            </div>
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) handleResumeUpload(f);
              }}
            />
          </label>

          <input
            type="url"
            value={portfolioUrl}
            onChange={(e) => setPortfolioUrl(e.target.value)}
            placeholder="Portfolio / LinkedIn / GitHub Link (Optional)"
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.borderSubtle,
              color: theme.textPrimary,
            }}
            className="w-full rounded-xl border px-3 py-2.5 text-xs outline-none"
          />

          <textarea
            rows={3}
            required
            value={coverLetter}
            onChange={(e) => setCoverLetter(e.target.value)}
            placeholder="Cover Letter — Why are you a great fit for MEEi? *"
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.borderSubtle,
              color: theme.textPrimary,
            }}
            className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
          />

          <button
            type="submit"
            disabled={submittingApp}
            className="w-full min-h-[44px] rounded-xl golden-shine-btn text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{submittingApp ? 'Submitting Application...' : 'Submit Application'}</span>
          </button>
        </form>
      ) : selectedJob ? (
        /* JOB DETAILS SHEET */
        <div className="flex-1 overflow-y-auto no-scrollbar p-3.5 space-y-3.5 pb-10">
          <div
            style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
            className="rounded-2xl border p-4 space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[9.5px] font-black ${
                    selectedJob.status === 'Open'
                      ? 'bg-emerald-500/20 text-emerald-500'
                      : 'bg-rose-500/20 text-rose-500'
                  }`}
                >
                  {selectedJob.status}
                </span>
                <h3 className="text-base font-extrabold mt-1">{selectedJob.title}</h3>
              </div>
              <Briefcase className="w-5 h-5 shrink-0" style={{ color: theme.accentColor }} />
            </div>

            <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold" style={{ color: theme.textSecondary }}>
              <span className="inline-flex items-center gap-1">
                <Building2 className="w-3 h-3" /> {selectedJob.department}
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3 h-3" /> {selectedJob.workLocation}
              </span>
              <span>·</span>
              <span>{selectedJob.jobType}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Deadline: {selectedJob.deadlineIso || 'Open'}
              </span>
            </div>

            {selectedJob.salaryRange && (
              <p className="text-xs font-extrabold" style={{ color: theme.accentColor }}>
                Compensation: {selectedJob.salaryRange}
              </p>
            )}
          </div>

          <div
            style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
            className="rounded-2xl border p-4 space-y-3 text-xs leading-relaxed"
          >
            <div>
              <p className="font-extrabold mb-1">Role Description</p>
              <p style={{ color: theme.textSecondary }} className="whitespace-pre-line">
                {selectedJob.description}
              </p>
            </div>
            <div>
              <p className="font-extrabold mb-1">Responsibilities</p>
              <p style={{ color: theme.textSecondary }} className="whitespace-pre-line">
                {selectedJob.responsibilities}
              </p>
            </div>
            <div>
              <p className="font-extrabold mb-1">Required Skills &amp; Experience</p>
              <p style={{ color: theme.textSecondary }}>
                {selectedJob.requiredSkills} · Experience: {selectedJob.experience}
              </p>
            </div>
          </div>

          {existingAppForSelectedJob && (
            <div
              style={{ backgroundColor: theme.elevBg, borderColor: theme.borderSubtle }}
              className="rounded-xl border p-3 text-xs flex items-center justify-between"
            >
              <span>
                Your Application Status: <strong>{existingAppForSelectedJob.status}</strong>
              </span>
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            </div>
          )}

          <button
            type="button"
            disabled={!canApplySelectedJob}
            onClick={() => {
              setResubmitAppId(
                existingAppForSelectedJob ? existingAppForSelectedJob.appId : undefined
              );
              setApplyOpen(true);
            }}
            className="w-full min-h-[44px] rounded-xl golden-shine-btn text-xs font-extrabold cursor-pointer disabled:opacity-50"
          >
            {selectedJob.status === 'Closed'
              ? 'Applications Closed'
              : canApplySelectedJob
              ? existingAppForSelectedJob
                ? 'Resubmit Application'
                : 'Apply Now'
              : `Already Applied (${existingAppForSelectedJob?.status})`}
          </button>
        </div>
      ) : (
        /* USER VIEW: LISTINGS + MY APPLICATIONS */
        <div className="flex-1 overflow-y-auto no-scrollbar p-3.5 space-y-3 pb-10">
          <div
            style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
            className="grid grid-cols-2 gap-1 p-1 rounded-xl border"
          >
            <button
              type="button"
              onClick={() => setUserTab('listings')}
              style={{
                backgroundColor: userTab === 'listings' ? theme.elevBg : 'transparent',
                color: userTab === 'listings' ? theme.textPrimary : theme.textMuted,
              }}
              className="py-2 rounded-lg text-xs font-extrabold cursor-pointer"
            >
              Open Roles ({publishedJobs.length})
            </button>
            <button
              type="button"
              onClick={() => setUserTab('applications')}
              style={{
                backgroundColor: userTab === 'applications' ? theme.elevBg : 'transparent',
                color: userTab === 'applications' ? theme.textPrimary : theme.textMuted,
              }}
              className="py-2 rounded-lg text-xs font-extrabold cursor-pointer"
            >
              My Applications ({userApplications.length})
            </button>
          </div>

          {userTab === 'listings' ? (
            <>
              <div className="flex items-center gap-2">
                <div
                  style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
                  className="flex-1 flex items-center gap-2 rounded-xl border px-3 py-2"
                >
                  <Search className="w-3.5 h-3.5" style={{ color: theme.textMuted }} />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search roles, skills, departments..."
                    style={{ color: theme.textPrimary }}
                    className="flex-1 bg-transparent text-xs outline-none"
                  />
                </div>
                {(['All', 'Open', 'Closed'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setStatusFilter(f)}
                    style={{
                      backgroundColor: statusFilter === f ? theme.elevBg : theme.cardBg,
                      borderColor: statusFilter === f ? theme.accentColor : theme.borderSubtle,
                      color: statusFilter === f ? theme.textPrimary : theme.textMuted,
                    }}
                    className="px-2.5 py-2 rounded-xl border text-[10.5px] font-bold cursor-pointer"
                  >
                    {f}
                  </button>
                ))}
              </div>

              {visibleJobs.length === 0 ? (
                <div
                  style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
                  className="rounded-2xl border p-6 text-center space-y-2"
                >
                  <Briefcase className="w-6 h-6 mx-auto" style={{ color: theme.accentColor }} />
                  <p className="text-xs font-bold">No published roles match your filter.</p>
                  <p className="text-[11px]" style={{ color: theme.textMuted }}>
                    New MEEi Career openings published by Main Admin appear here live.
                  </p>
                </div>
              ) : (
                visibleJobs.map((job) => (
                  <button
                    key={job.jobId}
                    type="button"
                    onClick={() => setSelectedJob(job)}
                    style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
                    className="w-full text-left rounded-2xl border p-4 space-y-2 hover:border-amber-400/60 transition cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold truncate">{job.title}</p>
                        <p className="text-[11px] font-semibold" style={{ color: theme.accentColor }}>
                          {job.department} · {job.jobType} · {job.workLocation}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-black shrink-0 ${
                          job.status === 'Open'
                            ? 'bg-emerald-500/20 text-emerald-500'
                            : 'bg-rose-500/20 text-rose-500'
                        }`}
                      >
                        {job.status}
                      </span>
                    </div>
                    <p
                      className="text-xs font-medium line-clamp-2 leading-relaxed"
                      style={{ color: theme.textSecondary }}
                    >
                      {job.description}
                    </p>
                    <div className="flex items-center justify-between text-[10.5px]" style={{ color: theme.textMuted }}>
                      <span>{job.salaryRange || `Exp: ${job.experience}`}</span>
                      <span>Deadline: {job.deadlineIso || 'Open'}</span>
                    </div>
                  </button>
                ))
              )}
            </>
          ) : userApplications.length === 0 ? (
            <div
              style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
              className="rounded-2xl border p-6 text-center space-y-2"
            >
              <FileText className="w-6 h-6 mx-auto" style={{ color: theme.accentColor }} />
              <p className="text-xs font-bold">You have not applied to any MEEi Jobs yet.</p>
            </div>
          ) : (
            userApplications.map((app) => (
              <div
                key={app.appId}
                style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
                className="rounded-2xl border p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold truncate">{app.jobTitle}</p>
                    <p className="text-[11px]" style={{ color: theme.textMuted }}>
                      Resume: {app.resumeFileName}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 text-[9.5px] font-black shrink-0">
                    {app.status}
                  </span>
                </div>

                {app.adminNotes && (
                  <p
                    style={{ backgroundColor: theme.elevBg, color: theme.textSecondary }}
                    className="rounded-xl p-2.5 text-[11.5px] font-semibold"
                  >
                    Reviewer Note: {app.adminNotes}
                  </p>
                )}

                <div className="space-y-1">
                  {app.statusHistory.slice(-3).map((h, i) => (
                    <div
                      key={`${app.appId}_h_${i}`}
                      className="text-[10.5px] flex items-center justify-between gap-2"
                      style={{ color: theme.textMuted }}
                    >
                      <span>
                        • <strong>{h.status}</strong> — {h.note}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  {app.status !== 'Withdrawn' && app.status !== 'Selected' && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!user) return;
                        await withdrawJobApplication({ user, application: app });
                        onShowToast('Application withdrawn.');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-rose-500/20 text-rose-500 text-[11px] font-bold cursor-pointer"
                    >
                      Withdraw
                    </button>
                  )}
                  {(app.status === 'Withdrawn' || app.allowResubmission) && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetJob = publishedJobs.find((j) => j.jobId === app.jobId);
                        if (targetJob) {
                          setSelectedJob(targetJob);
                          setResubmitAppId(app.appId);
                          setApplyOpen(true);
                        } else {
                          onShowToast('Job posting is no longer accepting submissions.');
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl golden-shine-btn text-[11px] font-extrabold cursor-pointer"
                    >
                      Resubmit
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
