import { useState } from 'react';
import {
  AlertTriangle,
  Award,
  Ban,
  Check,
  ExternalLink,
  Flag,
  Lock,
  Shield,
  Users,
  VolumeX,
  X,
} from 'lucide-react';
import { COMMUNITY_REPORT_REASONS } from '../data/communityPilot';
import type {
  CommunityGroupCategory,
  CommunityGroupDoc,
  CommunityGroupVisibility,
  CommunityPostDoc,
  CommunityProfileDoc,
  CommunityReportReason,
  CommunityReportTargetType,
  ProfileSectionVisibilityKey,
  ProfileVisibility,
} from '../types/community';

function formatVisibilityLabel(v: ProfileVisibility): string {
  switch (v) {
    case 'everyone':
      return 'Everyone';
    case 'my_groups':
      return 'My groups';
    case 'only_me':
    default:
      return 'Only me';
  }
}

function getInitials(name: string): string {
  const parts = name
    .replace(/^Demo\s+/i, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() || '').join('') || 'KM';
}

// ---------------------------------------------------------------------------
// Report Modal
// ---------------------------------------------------------------------------
interface CommunityReportModalProps {
  target: {
    type: CommunityReportTargetType;
    id: string;
    authorUid: string;
    label: string;
  };
  onClose: () => void;
  onSubmit: (reason: CommunityReportReason, details: string) => Promise<void>;
}

export function CommunityReportModal({
  target,
  onClose,
  onSubmit,
}: CommunityReportModalProps) {
  const [reason, setReason] = useState<CommunityReportReason>('harassment');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(reason, details);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="community-report-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
              <Flag className="h-4 w-4" />
            </span>
            <div>
              <h3
                id="community-report-title"
                className="font-display text-base font-semibold text-slate-900 dark:text-white"
              >
                Report {target.type}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {target.label}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close report dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3.5">
          <div>
            <label
              htmlFor="report-reason"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Reason for report
            </label>
            <select
              id="report-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value as CommunityReportReason)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {COMMUNITY_REPORT_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="report-details"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Additional context for moderators (optional)
            </label>
            <textarea
              id="report-details"
              rows={3}
              maxLength={600}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Briefly describe what happened..."
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
            >
              <Flag className="h-3.5 w-3.5" />
              <span>{submitting ? 'Submitting...' : 'Submit Report'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Internal Share Modal
// ---------------------------------------------------------------------------
interface CommunityShareModalProps {
  post: CommunityPostDoc;
  joinedGroups: CommunityGroupDoc[];
  onClose: () => void;
  onShare: (params: {
    note: string;
    visibilityScope: 'campus' | 'group';
    groupId?: string;
    groupName?: string;
  }) => Promise<void>;
}

export function CommunityShareModal({
  post,
  joinedGroups,
  onClose,
  onShare,
}: CommunityShareModalProps) {
  const [note, setNote] = useState('');
  const [target, setTarget] = useState<string>('campus');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (target === 'campus') {
        await onShare({ note, visibilityScope: 'campus' });
      } else {
        const grp = joinedGroups.find((g) => g.id === target);
        await onShare({
          note,
          visibilityScope: 'group',
          groupId: grp?.id,
          groupName: grp?.name,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to share post.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="community-share-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3
              id="community-share-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-white"
            >
              Share Inside Campus Community
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Shares stay inside the verified Campus Community (no external DMs or file exports).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close share dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950">
          <p className="font-semibold text-slate-800 dark:text-slate-100">
            {post.title}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            By {post.authorName}
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="share-destination"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Share to
            </label>
            <select
              id="share-destination"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="campus">Campus-wide Feed</option>
              {joinedGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  Group: {g.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="share-note"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Add your note (optional)
            </label>
            <textarea
              id="share-note"
              rows={3}
              maxLength={1500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Why are you sharing this with peers or your group?"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
            >
              {submitting ? 'Sharing...' : 'Share Now'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Create Group Modal
// ---------------------------------------------------------------------------
interface CreateGroupModalProps {
  onClose: () => void;
  onCreate: (params: {
    name: string;
    category: CommunityGroupCategory;
    visibility: CommunityGroupVisibility;
    description: string;
    rulesText: string;
  }) => Promise<void>;
}

export function CreateGroupModal({ onClose, onCreate }: CreateGroupModalProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<CommunityGroupCategory>('study' as CommunityGroupCategory);
  const [visibility, setVisibility] = useState<CommunityGroupVisibility>('public');
  const [description, setDescription] = useState('');
  const [rulesText, setRulesText] = useState(
    '1. Be respectful and stay on-topic.\n2. Text and verified HTTPS links only.\n3. Follow KRMU Community Guidelines.',
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Ensure default category is valid ('course')
  const safeCategory: CommunityGroupCategory =
    category === 'course' ||
    category === 'hobby' ||
    category === 'club' ||
    category === 'hostel' ||
    category === 'project'
      ? category
      : 'course';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Group name must be at least 2 characters.');
      return;
    }
    if (!description.trim() || !rulesText.trim()) {
      setError('Please provide both a description and group rules.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreate({
        name: name.trim(),
        category: safeCategory,
        visibility,
        description: description.trim(),
        rulesText: rulesText.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create group.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-group-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <Users className="h-4 w-4" />
            </span>
            <div>
              <h3
                id="create-group-title"
                className="font-display text-base font-semibold text-slate-900 dark:text-white"
              >
                Create Campus Group
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                You will become the Group Admin and can invite or approve members.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close create group modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3.5">
          <div>
            <label
              htmlFor="group-name"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Group Name
            </label>
            <input
              id="group-name"
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., B.Tech CSE 2025 AI Study Circle"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="group-category"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Category
              </label>
              <select
                id="group-category"
                value={safeCategory}
                onChange={(e) => setCategory(e.target.value as CommunityGroupCategory)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="course">Course</option>
                <option value="hobby">Hobby</option>
                <option value="club">Club</option>
                <option value="hostel">Hostel</option>
                <option value="project">Project</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="group-visibility"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Access Type
              </label>
              <select
                id="group-visibility"
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as CommunityGroupVisibility)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="public">Public (instant join)</option>
                <option value="private">Private (admin approval required)</option>
                <option value="invite_only">Invite-only (group admin invites)</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="group-desc"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Description
            </label>
            <textarea
              id="group-desc"
              rows={2}
              required
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Purpose, course code, or activity focus..."
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="group-rules"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Group Rules
            </label>
            <textarea
              id="group-rules"
              rows={3}
              required
              maxLength={1000}
              value={rulesText}
              onChange={(e) => setRulesText(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
            >
              <Check className="h-3.5 w-3.5" />
              <span>{submitting ? 'Creating...' : 'Create Group'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Profile Viewer Modal (Enforces per-section visibility & hidden contact)
// ---------------------------------------------------------------------------
interface ProfileDetailModalProps {
  profile: CommunityProfileDoc;
  viewerUid: string;
  sharesActiveGroup: boolean;
  isFollowing: boolean;
  isMuted: boolean;
  onClose: () => void;
  onToggleFollow: () => void;
  onToggleMute: () => void;
  onBlock: () => void;
  onReport: () => void;
}

export function ProfileDetailModal({
  profile,
  viewerUid,
  sharesActiveGroup,
  isFollowing,
  isMuted,
  onClose,
  onToggleFollow,
  onToggleMute,
  onBlock,
  onReport,
}: ProfileDetailModalProps) {
  const isSelf = profile.uid === viewerUid;

  const canView = (section: ProfileSectionVisibilityKey): boolean => {
    if (isSelf) return true;
    const setting = profile.sectionVisibility?.[section] ?? 'only_me';
    if (setting === 'everyone') return true;
    if (setting === 'my_groups') return sharesActiveGroup;
    return false;
  };

  const showAcademic = canView('academic');
  const showBio = canView('bio');
  const showInterests = canView('interests');
  const showSkills = canView('skills');
  const showAchievements = canView('achievements');
  const showCollaborate = canView('collaborate');
  const showContact = isSelf || (!profile.contactHidden && canView('contact'));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-detail-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-sm font-bold text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              {getInitials(profile.realName)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  id="profile-detail-title"
                  className="font-display text-lg font-bold text-slate-900 dark:text-white"
                >
                  {profile.realName}
                </h3>
                {profile.isDemo && (
                  <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200">
                    Demo
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="capitalize font-medium text-slate-700 dark:text-slate-200">
                  {profile.accountType}
                </span>
                {' · '}
                <span className="tabular-nums">{profile.followersCount}</span> followers
                {' · '}
                <span className="tabular-nums">{profile.followingCount}</span> following
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close profile dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Action Bar — Never includes Direct Messages */}
        {!isSelf && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-y border-slate-100 py-3 dark:border-slate-800">
            <button
              type="button"
              onClick={onToggleFollow}
              className={
                isFollowing
                  ? 'rounded-xl border border-krmu-navy/30 bg-krmu-gold-soft/75 px-3.5 py-1.5 text-xs font-semibold text-krmu-navy dark:border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-200'
                  : 'rounded-xl bg-krmu-navy px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950'
              }
            >
              {isFollowing ? 'Following' : 'Follow'}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <VolumeX className="h-3.5 w-3.5" />
              <span>{isMuted ? 'Unmute' : 'Mute'}</span>
            </button>
            <button
              type="button"
              onClick={onBlock}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-300 dark:hover:bg-rose-950/30"
            >
              <Ban className="h-3.5 w-3.5" />
              <span>Block</span>
            </button>
            <button
              type="button"
              onClick={onReport}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Flag className="h-3.5 w-3.5" />
              <span>Report</span>
            </button>
          </div>
        )}

        <div className="mt-4 space-y-4 text-xs">
          {/* Academic */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                Programme &amp; Year
              </span>
              <span className="text-[11px] text-slate-400">
                Visibility: {formatVisibilityLabel(profile.sectionVisibility?.academic ?? 'only_me')}
              </span>
            </div>
            {showAcademic ? (
              <p className="mt-1.5 text-slate-700 dark:text-slate-300">
                {profile.programme} · {profile.year}
              </p>
            ) : (
              <p className="mt-1.5 inline-flex items-center gap-1 text-slate-400">
                <Lock className="h-3 w-3" />
                <span>Restricted by member privacy setting</span>
              </p>
            )}
          </div>

          {/* Collaborate */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                Collaboration Status
              </span>
              <span className="text-[11px] text-slate-400">
                Visibility: {formatVisibilityLabel(profile.sectionVisibility?.collaborate ?? 'only_me')}
              </span>
            </div>
            {showCollaborate ? (
              <p className="mt-1.5 font-medium text-slate-700 dark:text-slate-200">
                {profile.openToCollaborate
                  ? 'Open to collaborate on projects, hackathons & study groups'
                  : 'Currently not seeking new collaborations'}
              </p>
            ) : (
              <p className="mt-1.5 inline-flex items-center gap-1 text-slate-400">
                <Lock className="h-3 w-3" />
                <span>Restricted by member privacy setting</span>
              </p>
            )}
          </div>

          {/* Bio */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                Bio
              </span>
              <span className="text-[11px] text-slate-400">
                Visibility: {formatVisibilityLabel(profile.sectionVisibility?.bio ?? 'only_me')}
              </span>
            </div>
            {showBio ? (
              <p className="mt-1.5 leading-relaxed text-slate-700 dark:text-slate-300">
                {profile.bio || 'No bio added yet.'}
              </p>
            ) : (
              <p className="mt-1.5 inline-flex items-center gap-1 text-slate-400">
                <Lock className="h-3 w-3" />
                <span>Restricted by member privacy setting</span>
              </p>
            )}
          </div>

          {/* Interests & Skills */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  Interests
                </span>
                <span className="text-[11px] text-slate-400">
                  {formatVisibilityLabel(profile.sectionVisibility?.interests ?? 'only_me')}
                </span>
              </div>
              {showInterests ? (
                <p className="mt-1.5 text-slate-700 dark:text-slate-300">
                  {profile.interests.length > 0 ? profile.interests.join(', ') : 'None listed'}
                </p>
              ) : (
                <p className="mt-1.5 inline-flex items-center gap-1 text-slate-400">
                  <Lock className="h-3 w-3" />
                  <span>Private</span>
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  Skills
                </span>
                <span className="text-[11px] text-slate-400">
                  {formatVisibilityLabel(profile.sectionVisibility?.skills ?? 'only_me')}
                </span>
              </div>
              {showSkills ? (
                <p className="mt-1.5 text-slate-700 dark:text-slate-300">
                  {profile.skills.length > 0 ? profile.skills.join(', ') : 'None listed'}
                </p>
              ) : (
                <p className="mt-1.5 inline-flex items-center gap-1 text-slate-400">
                  <Lock className="h-3 w-3" />
                  <span>Private</span>
                </p>
              )}
            </div>
          </div>

          {/* Achievements */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                <Award className="h-3.5 w-3.5 text-krmu-navy dark:text-krmu-gold" />
                <span>Certificates &amp; Projects</span>
              </span>
              <span className="text-[11px] text-slate-400">
                Visibility: {formatVisibilityLabel(profile.sectionVisibility?.achievements ?? 'only_me')}
              </span>
            </div>
            {showAchievements ? (
              profile.achievements.length > 0 ? (
                <ul className="mt-2 space-y-2">
                  {profile.achievements.map((ach) => (
                    <li
                      key={ach.id}
                      className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <p className="font-semibold text-slate-800 dark:text-slate-100">
                        {ach.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {ach.category === 'certificate' ? 'Certificate' : 'Project'} ·{' '}
                        {ach.issuerOrContext} {ach.year ? `· ${ach.year}` : ''}
                      </p>
                      {ach.linkUrl && (
                        <a
                          href={ach.linkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-krmu-navy underline dark:text-krmu-gold"
                        >
                          <span>View reference link</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1.5 text-slate-500">No achievements added yet.</p>
              )
            ) : (
              <p className="mt-1.5 inline-flex items-center gap-1 text-slate-400">
                <Lock className="h-3 w-3" />
                <span>Restricted by member privacy setting</span>
              </p>
            )}
          </div>

          {/* Contact Details (Always hidden by default) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                <Shield className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>Contact Details</span>
              </span>
              <span className="text-[11px] text-slate-400">
                {profile.contactHidden
                  ? 'Hidden by default'
                  : formatVisibilityLabel(profile.sectionVisibility?.contact ?? 'only_me')}
              </span>
            </div>
            {showContact && profile.contactNote ? (
              <p className="mt-1.5 text-slate-700 dark:text-slate-300">{profile.contactNote}</p>
            ) : (
              <p className="mt-1.5 inline-flex items-center gap-1 text-slate-400">
                <Lock className="h-3 w-3" />
                <span>
                  {profile.contactHidden
                    ? 'Contact details are hidden by default.'
                    : 'No contact handle shared for your visibility tier.'}
                </span>
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
            Pilot rule: No direct messages or relationship status.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
