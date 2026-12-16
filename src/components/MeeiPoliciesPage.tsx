import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  FileText,
  MessageSquareWarning,
  Save,
  Search,
  Send,
  Shield,
} from 'lucide-react';
import {
  CreatorTheme,
  GrievanceCategory,
  GrievanceTicketRecord,
  LegalPolicySection,
} from '../types/creator';
import {
  MAIN_ADMIN_EMAIL,
  saveLegalPolicyByAdmin,
  submitGrievanceTicket,
  updateGrievanceTicketByAdmin,
} from '../firebase';

interface MeeiPoliciesPageProps {
  theme: CreatorTheme;
  user: User | null;
  profileName: string;
  isMainAdmin: boolean;
  policies: LegalPolicySection[];
  grievanceTickets: GrievanceTicketRecord[];
  onBack: () => void;
  onShowToast: (msg: string) => void;
}

const GRIEVANCE_CATEGORIES: GrievanceCategory[] = [
  'Privacy',
  'Payment',
  'Copyright',
  'Harassment',
  'Suspension Appeal',
  'General',
];

export const MeeiPoliciesPage: React.FC<MeeiPoliciesPageProps> = ({
  theme,
  user,
  profileName,
  isMainAdmin,
  policies,
  grievanceTickets,
  onBack,
  onShowToast,
}) => {
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<LegalPolicySection | null>(null);
  const [savingPolicy, setSavingPolicy] = useState(false);

  const [category, setCategory] = useState<GrievanceCategory>('General');
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [submittingTicket, setSubmittingTicket] = useState(false);

  const [adminReplyDrafts, setAdminReplyDrafts] = useState<
    Record<string, { status: 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED'; response: string }>
  >({});

  const filteredPolicies = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return policies;
    return policies.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.body.toLowerCase().includes(q)
    );
  }, [policies, query]);

  const handleStartEdit = (policy: LegalPolicySection) => {
    setEditingId(policy.policyId);
    setEditDraft({ ...policy });
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isMainAdmin || !editDraft) return;
    setSavingPolicy(true);
    try {
      await saveLegalPolicyByAdmin({ adminUser: user, policy: editDraft });
      setEditingId(null);
      setEditDraft(null);
      onShowToast('Policy section updated & published.');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to save policy.');
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleSubmitGrievance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onShowToast('Please sign in to submit an official grievance ticket.');
      return;
    }
    if (!subject.trim() || !details.trim()) {
      onShowToast('Please fill in both subject and detailed explanation.');
      return;
    }
    setSubmittingTicket(true);
    try {
      await submitGrievanceTicket({
        user,
        ownerName: profileName || user.displayName || 'MEEi Member',
        category,
        subject: subject.trim(),
        details: details.trim(),
      });
      setSubject('');
      setDetails('');
      onShowToast('Grievance ticket submitted to MEEi Official Support.');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to submit grievance.');
    } finally {
      setSubmittingTicket(false);
    }
  };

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
          onClick={onBack}
          style={{ backgroundColor: theme.elevBg, color: theme.textPrimary }}
          className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
          aria-label="Back to Settings"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-extrabold truncate">Policies &amp; Terms</h2>
          <p className="text-[11px] truncate" style={{ color: theme.textMuted }}>
            10 Official MEEi Rules · Support &amp; Grievance Desk
          </p>
        </div>
        <FileText className="w-4 h-4 shrink-0" style={{ color: theme.accentColor }} />
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar p-3.5 space-y-3.5 pb-10">
        {/* Search Box */}
        <div
          style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
          className="flex items-center gap-2 rounded-2xl border px-3 py-2"
        >
          <Search className="w-4 h-4 shrink-0" style={{ color: theme.textMuted }} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search terms, age rules, payments, chargebacks..."
            style={{ color: theme.textPrimary }}
            className="flex-1 bg-transparent text-xs outline-none"
          />
        </div>

        {/* 10 Policy Sections */}
        {filteredPolicies.map((policy) => {
          const isEditing = editingId === policy.policyId && editDraft;
          return (
            <div
              key={policy.policyId}
              style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
              className="rounded-2xl border p-4 space-y-2.5"
            >
              {isEditing && editDraft ? (
                <form onSubmit={handleSavePolicy} className="space-y-2.5">
                  <input
                    type="text"
                    value={editDraft.title}
                    onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                    style={{
                      backgroundColor: theme.elevBg,
                      borderColor: theme.borderSubtle,
                      color: theme.textPrimary,
                    }}
                    className="w-full rounded-xl border px-3 py-2 text-xs font-bold outline-none"
                  />
                  <input
                    type="text"
                    value={editDraft.summary}
                    onChange={(e) => setEditDraft({ ...editDraft, summary: e.target.value })}
                    style={{
                      backgroundColor: theme.elevBg,
                      borderColor: theme.borderSubtle,
                      color: theme.textPrimary,
                    }}
                    className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                  />
                  <textarea
                    rows={6}
                    value={editDraft.body}
                    onChange={(e) => setEditDraft({ ...editDraft, body: e.target.value })}
                    style={{
                      backgroundColor: theme.elevBg,
                      borderColor: theme.borderSubtle,
                      color: theme.textPrimary,
                    }}
                    className="w-full rounded-xl border px-3 py-2 text-xs leading-relaxed outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={editDraft.version}
                      onChange={(e) => setEditDraft({ ...editDraft, version: e.target.value })}
                      placeholder="v2.5"
                      style={{
                        backgroundColor: theme.elevBg,
                        borderColor: theme.borderSubtle,
                        color: theme.textPrimary,
                      }}
                      className="w-24 rounded-xl border px-3 py-1.5 text-xs outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setEditDraft(null);
                      }}
                      style={{ backgroundColor: theme.elevBg, color: theme.textPrimary }}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingPolicy}
                      className="flex-1 py-1.5 rounded-xl golden-shine-btn text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{savingPolicy ? 'Saving...' : 'Save Policy'}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold leading-snug">{policy.title}</h3>
                      <p
                        className="text-[11.5px] font-semibold mt-0.5"
                        style={{ color: theme.accentColor }}
                      >
                        {policy.summary}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        style={{ backgroundColor: theme.elevBg, color: theme.textMuted }}
                        className="px-2 py-0.5 rounded-full text-[9.5px] font-bold"
                      >
                        {policy.version}
                      </span>
                      {isMainAdmin && (
                        <button
                          type="button"
                          onClick={() => handleStartEdit(policy)}
                          style={{ backgroundColor: theme.elevBg, color: theme.accentColor }}
                          className="p-1.5 rounded-lg cursor-pointer"
                          title="Main Admin Edit Policy"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p
                    className="text-[12.5px] font-medium leading-relaxed whitespace-pre-line"
                    style={{ color: theme.textSecondary }}
                  >
                    {policy.body}
                  </p>
                </>
              )}
            </div>
          );
        })}

        {/* Section 10: Interactive Complaints & Grievance Support Portal */}
        <div
          style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
          className="rounded-2xl border p-4 space-y-3"
        >
          <div className="flex items-center gap-2">
            <MessageSquareWarning className="w-4 h-4 text-amber-500 shrink-0" />
            <div>
              <h3 className="text-sm font-extrabold">
                Official Complaints &amp; Grievance Form
              </h3>
              <p className="text-[11px]" style={{ color: theme.textMuted }}>
                Reviewed directly by MEEi Main Admin ({MAIN_ADMIN_EMAIL})
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmitGrievance} className="space-y-2.5">
            <div className="grid grid-cols-3 gap-1.5">
              {GRIEVANCE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  style={{
                    backgroundColor: category === cat ? theme.elevBg : 'transparent',
                    borderColor: category === cat ? theme.accentColor : theme.borderSubtle,
                    color: category === cat ? theme.textPrimary : theme.textMuted,
                  }}
                  className="py-1.5 px-2 rounded-xl border text-[10.5px] font-bold truncate cursor-pointer"
                >
                  {cat}
                </button>
              ))}
            </div>

            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Ticket Subject (e.g. Payment reconciliation / Appeal)"
              style={{
                backgroundColor: theme.elevBg,
                borderColor: theme.borderSubtle,
                color: theme.textPrimary,
              }}
              className="w-full rounded-xl border px-3 py-2 text-xs font-semibold outline-none"
            />

            <textarea
              rows={3}
              required
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Explain your complaint, transaction ID, or suspension appeal clearly..."
              style={{
                backgroundColor: theme.elevBg,
                borderColor: theme.borderSubtle,
                color: theme.textPrimary,
              }}
              className="w-full rounded-xl border px-3 py-2 text-xs font-medium outline-none"
            />

            <button
              type="submit"
              disabled={submittingTicket}
              className="w-full min-h-[40px] rounded-xl golden-shine-btn text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submittingTicket ? 'Submitting Ticket...' : 'Submit Grievance Ticket'}</span>
            </button>
          </form>

          {/* Submitted Tickets Tracker */}
          {grievanceTickets.length > 0 && (
            <div className="pt-2 space-y-2 border-t" style={{ borderColor: theme.borderSubtle }}>
              <p className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: theme.accentColor }}>
                {isMainAdmin ? `All Grievance Tickets (${grievanceTickets.length})` : `Your Tickets (${grievanceTickets.length})`}
              </p>
              {grievanceTickets.map((t) => {
                const draft = adminReplyDrafts[t.ticketId] || {
                  status: t.status,
                  response: t.adminResponse || '',
                };
                return (
                  <div
                    key={t.ticketId}
                    style={{ backgroundColor: theme.elevBg, borderColor: theme.borderSubtle }}
                    className="rounded-xl border p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold truncate">
                        [{t.category}] {t.subject}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-black shrink-0 ${
                          t.status === 'RESOLVED'
                            ? 'bg-emerald-500/20 text-emerald-500'
                            : t.status === 'UNDER_REVIEW'
                            ? 'bg-amber-500/20 text-amber-500'
                            : 'bg-[#F4C96B]/20 text-[#F6D365]'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                    <p className="text-[12px] font-semibold" style={{ color: theme.textSecondary }}>
                      {t.details}
                    </p>
                    {t.adminResponse && (
                      <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-2 text-[11.5px] font-semibold text-emerald-500 flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>Admin Response: {t.adminResponse}</span>
                      </div>
                    )}
                    {isMainAdmin && user && (
                      <div className="pt-1.5 border-t space-y-2" style={{ borderColor: theme.borderSubtle }}>
                        <div className="flex items-center gap-1.5 text-[10px] font-bold" style={{ color: theme.accentColor }}>
                          <Shield className="w-3 h-3" />
                          <span>Main Admin Resolution ({t.ownerEmail})</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {(['OPEN', 'UNDER_REVIEW', 'RESOLVED'] as const).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() =>
                                setAdminReplyDrafts((prev) => ({
                                  ...prev,
                                  [t.ticketId]: { ...draft, status: st },
                                }))
                              }
                              style={{
                                backgroundColor: draft.status === st ? theme.cardBg : 'transparent',
                                borderColor: draft.status === st ? theme.accentColor : theme.borderSubtle,
                              }}
                              className="px-2 py-1 rounded-lg border text-[9.5px] font-bold cursor-pointer"
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={draft.response}
                            onChange={(e) =>
                              setAdminReplyDrafts((prev) => ({
                                ...prev,
                                [t.ticketId]: { ...draft, response: e.target.value },
                              }))
                            }
                            placeholder="Write official resolution note..."
                            style={{
                              backgroundColor: theme.cardBg,
                              borderColor: theme.borderSubtle,
                              color: theme.textPrimary,
                            }}
                            className="flex-1 rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              await updateGrievanceTicketByAdmin({
                                adminUser: user,
                                ticketId: t.ticketId,
                                recipientUid: t.ownerUid,
                                status: draft.status,
                                adminResponse: draft.response,
                              });
                              onShowToast('Ticket response sent to user.');
                            }}
                            className="px-3 py-1.5 rounded-lg golden-shine-btn text-[11px] font-extrabold cursor-pointer shrink-0"
                          >
                            Update
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
