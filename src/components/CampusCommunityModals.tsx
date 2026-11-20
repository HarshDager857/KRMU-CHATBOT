import { useState } from 'react';
import {
  AlertTriangle,
  Award,
  Ban,
  Check,
  ExternalLink,
  Flag,
  Lock,
  Send,
  Shield,
  Users,
  VolumeX,
  X,
} from 'lucide-react';
import {
  COMMUNITY_GUIDELINES_SECTIONS,
  COMMUNITY_REPORT_REASONS,
  formatCommunityPostTitle,
} from '../data/communityPilot';
import type {
  CommunityAchievementCategory,
  CommunityGroupCategory,
  CommunityGroupDoc,
  CommunityGroupVisibility,
  CommunityMembershipDoc,
  CommunityPostDoc,
  CommunityPostType,
  CommunityProfileDoc,
  CommunityReportReason,
  CommunityReportTargetType,
  CommunityTeammateKind,
  CommunityTopicDoc,
  CommunityTopicId,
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
            {formatCommunityPostTitle(post.title, post.isDemo)}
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

// ---------------------------------------------------------------------------
// Confirm Block Modal
// ---------------------------------------------------------------------------
interface ConfirmBlockModalProps {
  targetName: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmBlockModal({
  targetName,
  busy = false,
  onCancel,
  onConfirm,
}: ConfirmBlockModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-block-title"
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
            <Ban className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3
              id="confirm-block-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-white"
            >
              Block {targetName}?
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              You and {targetName} will no longer see each other&apos;s posts, replies, or profiles in Campus Community. You can unblock anytime under Safety and blocking.
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-[38px] rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="min-h-[38px] rounded-xl bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
          >
            {busy ? 'Blocking...' : 'Block user'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Community Guidelines Modal (opened from Pilot Rules popover)
// ---------------------------------------------------------------------------
interface CommunityGuidelinesModalProps {
  onClose: () => void;
}

export function CommunityGuidelinesModal({ onClose }: CommunityGuidelinesModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="community-guidelines-modal-title"
    >
      <div className="max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 shadow-xl sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <Shield className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3
                id="community-guidelines-modal-title"
                className="font-display text-base font-semibold text-slate-900 dark:text-white"
              >
                KRMU Campus Community Guidelines
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                18+ verified students · Text &amp; HTTPS links only
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close Community Guidelines"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-2.5">
          {COMMUNITY_GUIDELINES_SECTIONS.map((sec) => (
            <div
              key={sec.title}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950"
            >
              <p className="font-semibold text-slate-900 dark:text-white">{sec.title}</p>
              <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">
                {sec.summary}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 flex justify-end border-t border-slate-100 pt-3 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Post Composer Modal (Bottom sheet on mobile, centered modal on desktop)
// ---------------------------------------------------------------------------
interface PostComposerModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  postType: CommunityPostType;
  setPostType: (t: CommunityPostType) => void;
  postTopic: CommunityTopicId;
  setPostTopic: (t: CommunityTopicId) => void;
  postScope: 'campus' | 'group';
  setPostScope: (s: 'campus' | 'group') => void;
  postGroupId: string;
  setPostGroupId: (id: string) => void;
  postTitle: string;
  setPostTitle: (v: string) => void;
  postBody: string;
  setPostBody: (v: string) => void;
  postLinkUrl: string;
  setPostLinkUrl: (v: string) => void;
  teammateKind: CommunityTeammateKind;
  setTeammateKind: (k: CommunityTeammateKind) => void;
  rolesNeeded: string;
  setRolesNeeded: (v: string) => void;
  achievementCategory: CommunityAchievementCategory;
  setAchievementCategory: (c: CommunityAchievementCategory) => void;
  topicsList: Array<Omit<CommunityTopicDoc, 'updatedAt'>>;
  joinedGroups: CommunityGroupDoc[];
  postingBusy: boolean;
  error: string | null;
}

const COMPOSER_TYPE_CHIPS: Array<{ id: CommunityPostType; label: string }> = [
  { id: 'discussion', label: 'Update' },
  { id: 'link', label: 'Link' },
  { id: 'achievement', label: 'Achievement' },
  { id: 'find_teammates', label: 'Find teammates' },
];

export function PostComposerModal({
  open,
  onClose,
  onSubmit,
  postType,
  setPostType,
  postTopic,
  setPostTopic,
  postScope,
  setPostScope,
  postGroupId,
  setPostGroupId,
  postTitle,
  setPostTitle,
  postBody,
  setPostBody,
  postLinkUrl,
  setPostLinkUrl,
  teammateKind,
  setTeammateKind,
  rolesNeeded,
  setRolesNeeded,
  achievementCategory,
  setAchievementCategory,
  topicsList,
  joinedGroups,
  postingBusy,
  error,
}: PostComposerModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="composer-modal-title"
    >
      <div className="flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="shrink-0 border-b border-slate-100 px-4 pt-3 pb-3 sm:px-6 sm:pt-5 dark:border-slate-800">
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-slate-200 sm:hidden dark:bg-slate-700" />
          <div className="flex items-center justify-between gap-3">
            <h3
              id="composer-modal-title"
              className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-white"
            >
              New post
            </h3>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Close post composer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4 sm:px-6">
            {/* Post type chips */}
            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Post type
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {COMPOSER_TYPE_CHIPS.map((chip) => {
                  const active = postType === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setPostType(chip.id)}
                      aria-pressed={active}
                      className={`min-h-[34px] rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-krmu-navy text-white dark:bg-krmu-gold dark:text-slate-950'
                          : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-krmu-navy/40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Topic + Audience */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="modal-post-topic"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Topic
                </label>
                <select
                  id="modal-post-topic"
                  value={postTopic}
                  onChange={(e) => setPostTopic(e.target.value as CommunityTopicId)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {topicsList.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="modal-post-audience"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Audience
                </label>
                <select
                  id="modal-post-audience"
                  value={postScope === 'campus' ? 'campus' : postGroupId}
                  onChange={(e) => {
                    if (e.target.value === 'campus') {
                      setPostScope('campus');
                      setPostGroupId('');
                    } else {
                      setPostScope('group');
                      setPostGroupId(e.target.value);
                    }
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="campus">Campus-wide</option>
                  {joinedGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      Group: {g.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {postType === 'find_teammates' && (
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950">
                <div>
                  <label
                    htmlFor="modal-teammate-kind"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Team activity
                  </label>
                  <select
                    id="modal-teammate-kind"
                    value={teammateKind}
                    onChange={(e) =>
                      setTeammateKind(e.target.value as CommunityTeammateKind)
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="project">Semester / Capstone Project</option>
                    <option value="hackathon">Hackathon Team</option>
                    <option value="study_group">Study Group</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="modal-teammate-roles"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Roles or skills needed
                  </label>
                  <input
                    id="modal-teammate-roles"
                    type="text"
                    maxLength={200}
                    value={rolesNeeded}
                    onChange={(e) => setRolesNeeded(e.target.value)}
                    placeholder="e.g., Frontend React dev, UI/UX"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            )}

            {postType === 'achievement' && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                <label
                  htmlFor="modal-ach-category"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Achievement type (eligible for faculty verification)
                </label>
                <select
                  id="modal-ach-category"
                  value={achievementCategory}
                  onChange={(e) =>
                    setAchievementCategory(e.target.value as CommunityAchievementCategory)
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="project">Academic / Technical Project</option>
                  <option value="certificate">Verified Course Certificate</option>
                </select>
              </div>
            )}

            <div>
              <label
                htmlFor="modal-post-title"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Title
              </label>
              <input
                id="modal-post-title"
                type="text"
                required
                maxLength={180}
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder="Clear, descriptive headline..."
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="modal-post-body"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Message
                </label>
                <span className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  {postBody.length} / 2000
                </span>
              </div>
              <textarea
                id="modal-post-body"
                rows={3}
                required
                maxLength={2000}
                value={postBody}
                onChange={(e) => setPostBody(e.target.value)}
                placeholder="Share your update, study note, project summary, or teammate call..."
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="modal-post-link"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Optional link (https://)
              </label>
              <input
                id="modal-post-link"
                type="url"
                maxLength={500}
                value={postLinkUrl}
                onChange={(e) => setPostLinkUrl(e.target.value)}
                placeholder="https://..."
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
              Community Guidelines: 18+ verified students, text &amp; HTTPS links only. No image/file uploads, no private info, and all posts are subject to moderation.
            </p>

            {error && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200">
                {error}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-100 bg-white px-4 py-3 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={postingBusy}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{postingBusy ? 'Publishing...' : 'Publish post'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Group Detail & Admin Modal
// ---------------------------------------------------------------------------
interface GroupDetailModalProps {
  group: CommunityGroupDoc;
  memberships: CommunityMembershipDoc[];
  profiles: CommunityProfileDoc[];
  viewerUid: string;
  inviteTargetUid: string;
  setInviteTargetUid: (uid: string) => void;
  onClose: () => void;
  onLeave: (membership: CommunityMembershipDoc) => void;
  onApproveDecline: (membership: CommunityMembershipDoc, approve: boolean) => void;
  onInvite: (group: CommunityGroupDoc) => void;
  onJoinOrRequest: (group: CommunityGroupDoc) => void;
  onRespondInvite: (groupId: string, accept: boolean) => void;
}

export function GroupDetailModal({
  group,
  memberships,
  profiles,
  viewerUid,
  inviteTargetUid,
  setInviteTargetUid,
  onClose,
  onLeave,
  onApproveDecline,
  onInvite,
  onJoinOrRequest,
  onRespondInvite,
}: GroupDetailModalProps) {
  const groupMemberships = memberships.filter((m) => m.groupId === group.id);
  const activeMembers = groupMemberships.filter((m) => m.status === 'active');
  const pendingRequests = groupMemberships.filter((m) => m.status === 'pending');
  const myMembership = groupMemberships.find((m) => m.userId === viewerUid);
  const isGroupAdmin =
    myMembership?.role === 'admin' && myMembership?.status === 'active';
  const invitableProfiles = profiles.filter(
    (p) => !p.isDemo && !groupMemberships.some((m) => m.userId === p.uid),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="group-detail-modal-title"
    >
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3
                id="group-detail-modal-title"
                className="font-display text-lg font-bold text-slate-900 dark:text-white"
              >
                {group.name}
              </h3>
              {group.isDemo && (
                <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200">
                  Demo
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Created by {group.creatorName} ·{' '}
              <span className="capitalize">{group.category}</span> ·{' '}
              <span className="capitalize">{group.visibility.replace('_', '-')}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close group details"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {group.description}
        </p>

        {/* Action row inside group modal */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {!myMembership && group.visibility !== 'invite_only' && (
            <button
              type="button"
              onClick={() => onJoinOrRequest(group)}
              className="min-h-[38px] rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
            >
              {group.visibility === 'public' ? 'Join Group' : 'Request Join'}
            </button>
          )}
          {myMembership?.status === 'invited' && (
            <>
              <button
                type="button"
                onClick={() => onRespondInvite(group.id, true)}
                className="min-h-[38px] rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white"
              >
                Accept Invite
              </button>
              <button
                type="button"
                onClick={() => onRespondInvite(group.id, false)}
                className="min-h-[38px] rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                Decline
              </button>
            </>
          )}
          {myMembership?.status === 'pending' && (
            <span className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-200">
              Approval Pending
            </span>
          )}
          {myMembership?.status === 'active' && (
            <span className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200">
              {myMembership.role === 'admin' ? 'Group Admin' : 'Member'}
            </span>
          )}
          {myMembership && myMembership.role !== 'admin' && (
            <button
              type="button"
              onClick={() => onLeave(myMembership)}
              className="min-h-[36px] rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-300 dark:hover:bg-rose-950/40"
            >
              Leave Group
            </button>
          )}
        </div>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950">
          <p className="font-semibold text-slate-800 dark:text-slate-100">Group Rules</p>
          <p className="mt-1 whitespace-pre-line leading-relaxed text-slate-600 dark:text-slate-300">
            {group.rulesText}
          </p>
        </div>

        <div className="mt-4">
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
            Active Members &amp; Admins ({activeMembers.length})
          </p>
          <ul className="mt-2 max-h-44 space-y-1.5 overflow-y-auto text-xs">
            {activeMembers.map((m) => (
              <li
                key={m.id}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-950"
              >
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {m.userName}
                </span>
                <span className="text-[11px] capitalize text-slate-500">{m.role}</span>
              </li>
            ))}
          </ul>
        </div>

        {isGroupAdmin && (
          <div className="mt-4 space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
            <div>
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                Pending Requests ({pendingRequests.length})
              </p>
              {pendingRequests.length === 0 ? (
                <p className="mt-1 text-[11px] text-slate-500">No pending join requests.</p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-xs">
                  {pendingRequests.map((req) => (
                    <li
                      key={req.id}
                      className="flex items-center justify-between rounded-lg border border-slate-200 p-2 dark:border-slate-700"
                    >
                      <span>{req.userName}</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => onApproveDecline(req, true)}
                          className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => onApproveDecline(req, false)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] text-slate-600 dark:border-slate-700 dark:text-slate-300"
                        >
                          Decline
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-100">
                Invite Verified Member
              </label>
              <div className="mt-1.5 flex gap-2">
                <select
                  value={inviteTargetUid}
                  onChange={(e) => setInviteTargetUid(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="">Select member...</option>
                  {invitableProfiles.map((p) => (
                    <option key={p.uid} value={p.uid}>
                      {p.realName} ({p.accountType})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!inviteTargetUid}
                  onClick={() => onInvite(group)}
                  className="rounded-xl bg-krmu-navy px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
                >
                  Invite
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
