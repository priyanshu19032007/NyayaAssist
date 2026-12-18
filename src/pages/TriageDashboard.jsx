import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Building2,
  ChevronRight,
  Clock,
  FileText,
  Info,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteComplaintRecord,
  fetchAlertLogs,
  fetchComplaints,
  updateComplaintStatus,
} from '../services/triageApi';

const CATEGORY_LABELS = {
  theft: 'Theft / Snatching',
  fraud: 'Cyber / UPI Fraud',
  harassment: 'Women Safety / Harassment',
  traffic: 'Road Accident',
  assault: 'Assault / Trespass',
  other: 'Property / Other',
};

const URGENCY_BADGE_CLASSES = {
  High: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900/70',
  Medium:
    'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/70',
  Low: 'bg-emerald-50 text-[#059669] border-emerald-200 dark:bg-emerald-950/50 dark:text-[#34D399] dark:border-emerald-900/70',
};

const STATUS_BADGE_CLASSES = {
  Pending:
    'bg-slate-100 text-slate-700 border-slate-200 dark:bg-neutral-900 dark:text-neutral-300 dark:border-neutral-700',
  Submitted:
    'bg-slate-100 text-slate-700 border-slate-200 dark:bg-neutral-900 dark:text-neutral-300 dark:border-neutral-700',
  'Under Review':
    'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900/70',
  Verified:
    'bg-blue-50 text-[#1D4ED8] border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-900/70',
  'Verified by Thane':
    'bg-blue-50 text-[#1D4ED8] border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-900/70',
  'Action Taken':
    'bg-emerald-50 text-[#059669] border-emerald-200 dark:bg-emerald-950/50 dark:text-[#34D399] dark:border-emerald-900/70',
  'Under Investigation':
    'bg-emerald-50 text-[#059669] border-emerald-200 dark:bg-emerald-950/50 dark:text-[#34D399] dark:border-emerald-900/70',
  Rejected:
    'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900/70',
};

const DEMO_PILL_CLASSES =
  'inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/80';

const USER_DELETED_PILL_CLASSES =
  'inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/80';

function formatDateTime(iso) {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function TriageDashboard({ showToast, onAuthError, registerBackHandler }) {
  const [complaints, setComplaints] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [officerNoteDraft, setOfficerNoteDraft] = useState('');
  const [stationDraft, setStationDraft] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [deletingId, setDeletingId] = useState('');
  const [isAlertsOpen, setIsAlertsOpen] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [list, logs] = await Promise.all([
        fetchComplaints(),
        fetchAlertLogs(),
      ]);
      setComplaints(list);
      setAlerts(logs);
    } catch (err) {
      if (err?.isAuthError) {
        if (showToast) {
          showToast('Admin session expired. Please login again.', 'warning', 3600);
        }
        onAuthError?.();
      }
    } finally {
      setIsLoading(false);
    }
  }, [onAuthError, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!registerBackHandler) return undefined;
    registerBackHandler(() => {
      if (isAlertsOpen) {
        setIsAlertsOpen(false);
        return true;
      }
      if (selectedComplaint) {
        setSelectedComplaint(null);
        return true;
      }
      return false;
    });
    return () => registerBackHandler(null);
  }, [registerBackHandler, isAlertsOpen, selectedComplaint]);

  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        if (isAlertsOpen) setIsAlertsOpen(false);
        else if (selectedComplaint) setSelectedComplaint(null);
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isAlertsOpen, selectedComplaint]);

  const openDrawer = (item) => {
    setSelectedComplaint(item);
    setOfficerNoteDraft(item.latestNote || '');
    setStationDraft(item.policeStation || '');
  };

  const isDemoFallback = useMemo(
    () => complaints.some((c) => Boolean(c.isDemo)),
    [complaints]
  );

  const kpis = useMemo(() => {
    const total = complaints.length;
    const highUrgency = complaints.filter((c) => c.urgency === 'High').length;
    const pendingVerification = complaints.filter(
      (c) => c.status === 'Submitted' || c.status === 'Pending'
    ).length;
    const underInvestigation = complaints.filter(
      (c) => c.status === 'Under Investigation'
    ).length;
    return { total, highUrgency, pendingVerification, underInvestigation };
  }, [complaints]);

  const filteredComplaints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return complaints.filter((item) => {
      if (urgencyFilter !== 'All' && item.urgency !== urgencyFilter) {
        return false;
      }
      if (categoryFilter !== 'All' && item.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== 'All' && item.status !== statusFilter) {
        return false;
      }
      if (!q) return true;

      const bnsMatch = (item.bnsSections || []).some(
        (sec) =>
          String(sec.bns || '').toLowerCase().includes(q) ||
          String(sec.ipc || '').toLowerCase().includes(q) ||
          String(sec.title || '').toLowerCase().includes(q)
      );

      return (
        String(item.trackingId || '').toLowerCase().includes(q) ||
        String(item.citizenName || '').toLowerCase().includes(q) ||
        String(item.policeStation || '').toLowerCase().includes(q) ||
        bnsMatch
      );
    });
  }, [complaints, searchQuery, urgencyFilter, categoryFilter, statusFilter]);

  const handleDeleteComplaint = async (e, item) => {
    e.stopPropagation();
    const id = item?.trackingId;
    if (!id) return;
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Delete complaint ${id}? This action cannot be undone.`)
    ) {
      return;
    }

    setDeletingId(id);
    try {
      await deleteComplaintRecord(id);
      setComplaints((prev) => prev.filter((c) => c.trackingId !== id));
      if (selectedComplaint?.trackingId === id) {
        setSelectedComplaint(null);
      }
      if (showToast) {
        showToast(`Complaint ${id} deleted.`, 'info', 3000);
      }
    } catch (err) {
      if (err?.isAuthError) {
        onAuthError?.();
      } else if (showToast) {
        showToast(err?.message || 'Unable to delete complaint.', 'warning', 3200);
      }
    } finally {
      setDeletingId('');
    }
  };

  const handleAdvanceStatus = async ({ nextStatus, nextStageIndex }) => {
    if (!selectedComplaint) return;
    setIsUpdating(true);
    try {
      const res = await updateComplaintStatus(selectedComplaint.trackingId, {
        status: nextStatus,
        currentStageIndex: nextStageIndex,
        policeStation: stationDraft.trim() || selectedComplaint.policeStation,
        officerNote: officerNoteDraft.trim() || selectedComplaint.latestNote,
        notifyChannel: ['sms', 'email'],
      });

      const [refreshedList, refreshedAlerts] = await Promise.all([
        fetchComplaints(),
        fetchAlertLogs(),
      ]);
      setComplaints(refreshedList);
      setAlerts(refreshedAlerts);

      const updatedMatch =
        refreshedList.find(
          (c) => c.trackingId === selectedComplaint.trackingId
        ) || res.complaint;
      if (updatedMatch) {
        setSelectedComplaint(updatedMatch);
        setOfficerNoteDraft(updatedMatch.latestNote || '');
        setStationDraft(updatedMatch.policeStation || '');
      }

      if (showToast) {
        showToast(
          `Status updated to ${nextStatus} — Amazon SNS alert triggered!`,
          'success',
          3800
        );
      }
    } catch (err) {
      if (err?.isAuthError) {
        onAuthError?.();
      } else if (showToast) {
        showToast(err?.message || 'Unable to update complaint status.', 'warning', 3400);
      }
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1D4ED8] dark:text-blue-400">
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Police Station Officer Portal</span>
            </span>
            {isDemoFallback && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/60 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                <Info className="h-3 w-3" aria-hidden="true" />
                <span>Demo Data</span>
              </span>
            )}
          </div>
          <h1 className="text-lg sm:text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Thane Triage Queue &amp; Alerts
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400">
            Priority-sorted citizen FIR complaints with instant verification and Amazon SNS citizen notifications.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isLoading}
            onClick={loadData}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 hover:border-[#1D4ED8] px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] shadow-sm disabled:opacity-60 transition-colors"
          >
            <RefreshCw
              className={`h-4 w-4 text-[#1D4ED8] dark:text-blue-400 ${
                isLoading ? 'animate-spin' : ''
              }`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAlertsOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 hover:border-[#EA580C] dark:hover:border-[#FB923C] px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] shadow-sm transition-colors"
          >
            <Bell className="h-4 w-4 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
            <span>Alerts Log</span>
            <span className="rounded-full bg-orange-100 dark:bg-orange-950/70 px-2 py-0.5 text-[11px] font-bold text-[#EA580C] dark:text-[#FB923C]">
              {alerts.length}
            </span>
          </button>
        </div>
      </div>

      <section
        aria-label="Complaint triage summary"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4"
      >
        <div className="rounded-2xl border border-slate-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-3 sm:p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 dark:text-neutral-400">
            Total Complaints
          </p>
          <p className="text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9] mt-1">
            {kpis.total}
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200/80 dark:border-rose-900/50 bg-white dark:bg-neutral-950 p-3 sm:p-4 shadow-sm">
          <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>High Urgency</span>
          </p>
          <p className="text-xl sm:text-2xl font-bold text-rose-700 dark:text-rose-300 mt-1">
            {kpis.highUrgency}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200/80 dark:border-amber-900/50 bg-white dark:bg-neutral-950 p-3 sm:p-4 shadow-sm">
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pending Verification</span>
          </p>
          <p className="text-xl sm:text-2xl font-bold text-[#EA580C] dark:text-[#FB923C] mt-1">
            {kpis.pendingVerification}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 bg-white dark:bg-neutral-950 p-3 sm:p-4 shadow-sm">
          <p className="text-xs font-semibold text-[#059669] dark:text-[#34D399] flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Under Investigation</span>
          </p>
          <p className="text-xl sm:text-2xl font-bold text-[#059669] dark:text-[#34D399] mt-1">
            {kpis.underInvestigation}
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-3 sm:p-4 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5 sm:gap-3">
          <div className="relative w-full lg:flex-1">
            <Search
              className="h-4 w-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              maxLength={100}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Tracking ID, citizen, or BNS section..."
              aria-label="Search complaints"
              className="w-full rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-black ps-10 pe-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap lg:flex-nowrap items-center gap-2 sm:gap-2.5">
            <select
              value={urgencyFilter}
              onChange={(e) => setUrgencyFilter(e.target.value)}
              aria-label="Filter by urgency"
              className="w-full sm:w-auto rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-black px-3 py-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            >
              <option value="All">Urgency: All</option>
              <option value="High">High Urgency</option>
              <option value="Medium">Medium Urgency</option>
              <option value="Low">Low Urgency</option>
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="w-full sm:w-auto rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-black px-3 py-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            >
              <option value="All">Category: All</option>
              {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="col-span-2 sm:col-span-1 w-full sm:w-auto rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-black px-3 py-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            >
              <option value="All">Status: All</option>
              <option value="Submitted">Submitted</option>
              <option value="Under Review">Under Review</option>
              <option value="Verified">Verified</option>
              <option value="Verified by Thane">Verified by Thane</option>
              <option value="Action Taken">Action Taken</option>
              <option value="Under Investigation">Under Investigation</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-950 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-sm text-slate-500 dark:text-neutral-400">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Loading triage queue...</span>
          </div>
        ) : filteredComplaints.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              No matching complaints found
            </p>
            <p className="text-xs text-slate-500 dark:text-neutral-400">
              Try clearing your search query or adjusting the filters above.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-start text-sm border-collapse">
                <thead className="bg-slate-50 dark:bg-black border-b border-slate-200 dark:border-neutral-800 text-xs uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                  <tr>
                    <th className="px-4 py-3 text-start font-semibold">Urgency</th>
                    <th className="px-4 py-3 text-start font-semibold">Tracking ID</th>
                    <th className="px-4 py-3 text-start font-semibold">Citizen</th>
                    <th className="px-4 py-3 text-start font-semibold">Category</th>
                    <th className="px-4 py-3 text-start font-semibold">BNS Sections</th>
                    <th className="px-4 py-3 text-start font-semibold">Status</th>
                    <th className="px-4 py-3 text-end font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
                  {filteredComplaints.map((item) => (
                    <tr
                      key={item.trackingId}
                      onClick={() => openDrawer(item)}
                      className="cursor-pointer hover:bg-slate-50/90 dark:hover:bg-neutral-900/70 transition-colors"
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            URGENCY_BADGE_CLASSES[item.urgency] ||
                            URGENCY_BADGE_CLASSES.Medium
                          }`}
                        >
                          {item.urgency}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-[#1D4ED8] dark:text-blue-400">
                            {item.trackingId}
                          </span>
                          {item.isDemo && (
                            <span className={DEMO_PILL_CLASSES}>DEMO</span>
                          )}
                          {item.isDeletedByUser && (
                            <span className={USER_DELETED_PILL_CLASSES}>Deleted by User</span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          {item.citizenName}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-neutral-400">
                          {item.phone} • {(item.language || 'en').toUpperCase()}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 text-xs font-medium text-slate-700 dark:text-neutral-300 whitespace-nowrap">
                        {CATEGORY_LABELS[item.category] || item.category}
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1">
                          {(item.bnsSections || []).map((sec, idx) => (
                            <span
                              key={`${sec.bns}-${idx}`}
                              className="rounded-md bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-300"
                            >
                              BNS {sec.bns}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            STATUS_BADGE_CLASSES[item.status] ||
                            STATUS_BADGE_CLASSES.Submitted
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-end whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openDrawer(item);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-black hover:border-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 transition-colors"
                          >
                            <span>Inspect</span>
                            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === item.trackingId}
                            onClick={(e) => handleDeleteComplaint(e, item)}
                            aria-label={`Delete complaint ${item.trackingId}`}
                            title="Delete complaint"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-black text-slate-400 hover:border-rose-400 hover:bg-rose-50 hover:text-rose-600 dark:text-neutral-400 dark:hover:border-rose-800 dark:hover:bg-rose-950/60 dark:hover:text-rose-400 disabled:opacity-50 transition-colors"
                          >
                            {deletingId === item.trackingId ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden p-2.5 space-y-2.5">
              {filteredComplaints.map((item) => (
                <div
                  key={item.trackingId}
                  onClick={() => openDrawer(item)}
                  className="rounded-2xl border border-slate-200 dark:border-neutral-800 bg-slate-50/60 dark:bg-black p-3.5 space-y-2.5 hover:border-[#1D4ED8] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="font-mono text-xs font-bold text-[#1D4ED8] dark:text-blue-400 truncate">
                        {item.trackingId}
                      </span>
                      {item.isDemo && (
                        <span className={DEMO_PILL_CLASSES}>DEMO</span>
                      )}
                      {item.isDeletedByUser && (
                        <span className={USER_DELETED_PILL_CLASSES}>Deleted by User</span>
                      )}
                    </div>
                    <span
                      className={`shrink-0 inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        URGENCY_BADGE_CLASSES[item.urgency] ||
                        URGENCY_BADGE_CLASSES.Medium
                      }`}
                    >
                      {item.urgency}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                        {item.citizenName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-neutral-400">
                        {CATEGORY_LABELS[item.category] || item.category}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        STATUS_BADGE_CLASSES[item.status] ||
                        STATUS_BADGE_CLASSES.Submitted
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(item.bnsSections || []).map((sec, idx) => (
                      <span
                        key={`${sec.bns}-${idx}`}
                        className="rounded-md bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-300"
                      >
                        BNS {sec.bns}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openDrawer(item);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 hover:border-[#1D4ED8] px-3 py-2 text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 transition-colors"
                    >
                      <span>Inspect</span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === item.trackingId}
                      onClick={(e) => handleDeleteComplaint(e, item)}
                      aria-label={`Delete complaint ${item.trackingId}`}
                      title="Delete complaint"
                      className="shrink-0 inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-slate-400 hover:border-rose-400 hover:bg-rose-50 hover:text-rose-600 dark:text-neutral-400 dark:hover:border-rose-800 dark:hover:bg-rose-950/60 dark:hover:text-rose-400 disabled:opacity-50 transition-colors"
                    >
                      {deletingId === item.trackingId ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {selectedComplaint && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 dark:bg-black/75 backdrop-blur-[1px]"
          onClick={() => setSelectedComplaint(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Inspect complaint ${selectedComplaint.trackingId}`}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg h-full bg-white dark:bg-neutral-950 sm:border-s border-slate-200 dark:border-neutral-800 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-start justify-between gap-3 p-4 sm:p-5 border-b border-slate-200 dark:border-neutral-800">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-bold text-[#1D4ED8] dark:text-blue-400">
                    {selectedComplaint.trackingId}
                  </span>
                  {selectedComplaint.isDemo && (
                    <span className={DEMO_PILL_CLASSES}>DEMO</span>
                  )}
                  {selectedComplaint.isDeletedByUser && (
                    <span className={USER_DELETED_PILL_CLASSES}>Deleted by User</span>
                  )}
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                      URGENCY_BADGE_CLASSES[selectedComplaint.urgency] ||
                      URGENCY_BADGE_CLASSES.Medium
                    }`}
                  >
                    {selectedComplaint.urgency}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                      STATUS_BADGE_CLASSES[selectedComplaint.status] ||
                      STATUS_BADGE_CLASSES.Submitted
                    }`}
                  >
                    {selectedComplaint.status}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9] mt-1">
                  {selectedComplaint.citizenName}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setSelectedComplaint(null)}
                aria-label="Close inspection drawer"
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-900 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 sm:space-y-5 text-sm">
              {selectedComplaint.isDeletedByUser && (
                <div className="rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/80 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-semibold text-rose-800 dark:text-rose-300">
                  This complaint was deleted by the citizen
                  {selectedComplaint.deletedAt
                    ? ` on ${formatDateTime(selectedComplaint.deletedAt)}`
                    : '.'}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-black p-3.5 text-xs">
                <div className="flex items-center gap-2 text-slate-700 dark:text-neutral-300">
                  <Phone className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-blue-400 shrink-0" aria-hidden="true" />
                  <span>{selectedComplaint.phone}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700 dark:text-neutral-300 truncate">
                  <Mail className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-blue-400 shrink-0" aria-hidden="true" />
                  <span className="truncate">{selectedComplaint.email}</span>
                </div>
                <div className="text-slate-500 dark:text-neutral-400">
                  Category:{' '}
                  <strong className="text-[#0F172A] dark:text-[#F1F5F9]">
                    {CATEGORY_LABELS[selectedComplaint.category] ||
                      selectedComplaint.category}
                  </strong>
                </div>
                <div className="text-slate-500 dark:text-neutral-400">
                  Updated:{' '}
                  <strong className="text-[#0F172A] dark:text-[#F1F5F9]">
                    {formatDateTime(selectedComplaint.updatedAt)}
                  </strong>
                </div>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                  Citizen Statement
                </h3>
                <p className="rounded-2xl border border-slate-200 dark:border-neutral-800 bg-slate-50/60 dark:bg-black p-3.5 text-sm leading-relaxed text-[#0F172A] dark:text-[#F1F5F9]">
                  {selectedComplaint.narrative}
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                  Mapped BNS 2023 &amp; IPC Sections
                </h3>
                <div className="space-y-2">
                  {(selectedComplaint.bnsSections || []).map((sec, idx) => (
                    <div
                      key={`${sec.bns}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/60 dark:bg-black px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-bold text-[#1D4ED8] dark:text-blue-400 me-2">
                          BNS {sec.bns}
                        </span>
                        <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          {sec.title}
                        </span>
                        <span className="text-slate-500 dark:text-neutral-400 ms-2">
                          ({sec.ipc})
                        </span>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          sec.cognizable
                            ? 'bg-emerald-100 text-[#059669] dark:bg-emerald-950/60 dark:text-[#34D399]'
                            : 'bg-slate-200 text-slate-700 dark:bg-neutral-900 dark:text-neutral-300'
                        }`}
                      >
                        {sec.cognizable ? 'Cognizable' : 'Non-Cognizable'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {selectedComplaint.evidenceFiles?.length > 0 && (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                    Attached Evidence ({selectedComplaint.evidenceFiles.length})
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedComplaint.evidenceFiles.map((fileName, idx) => (
                      <span
                        key={`${fileName}-${idx}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-black px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-neutral-300"
                      >
                        <FileText className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-blue-400" aria-hidden="true" />
                        <span>{fileName}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <label className="block space-y-1.5">
                <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                  <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Assigned Police Station (Thane)</span>
                </span>
                <input
                  type="text"
                  maxLength={200}
                  value={stationDraft}
                  onChange={(e) => setStationDraft(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-black px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                  Officer Note (Included in Citizen Tracker)
                </span>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={officerNoteDraft}
                  onChange={(e) => setOfficerNoteDraft(e.target.value)}
                  placeholder="Enter verification remarks, IO assignment, or next steps..."
                  className="w-full rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-black px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </label>
            </div>

            <div className="sticky bottom-0 shrink-0 p-3.5 sm:p-5 border-t border-slate-200 dark:border-neutral-800 bg-slate-50/95 dark:bg-black/95 backdrop-blur-sm space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                  Updates status, saves review remarks &amp; notifies citizen
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { label: 'Under Review', stage: 1, cls: 'bg-amber-600 hover:bg-amber-700 text-white' },
                  { label: 'Verified', stage: 1, cls: 'bg-[#1D4ED8] hover:bg-blue-800 text-white' },
                  { label: 'Action Taken', stage: 2, cls: 'bg-[#059669] hover:bg-emerald-700 text-white' },
                  { label: 'Rejected', stage: 2, cls: 'bg-rose-600 hover:bg-rose-700 text-white' },
                ].map((action) => (
                  <button
                    key={action.label}
                    type="button"
                    disabled={isUpdating}
                    onClick={() =>
                      handleAdvanceStatus({
                        nextStatus: action.label,
                        nextStageIndex: action.stage,
                      })
                    }
                    className={`inline-flex items-center justify-center gap-1 rounded-xl disabled:opacity-60 px-2.5 py-2 text-xs font-semibold shadow-sm transition-colors ${action.cls}`}
                  >
                    {isUpdating ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : null}
                    <span>{action.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}

      {isAlertsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 dark:bg-black/75 backdrop-blur-[1px] p-0 sm:p-4"
          onClick={() => setIsAlertsOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Amazon SNS Alerts Log"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-xl rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 shadow-2xl overflow-hidden flex flex-col max-h-[85vh] sm:max-h-[80vh]"
          >
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 dark:border-neutral-800">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                <h2 className="text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Amazon SNS Dispatch Log
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsAlertsOpen(false)}
                aria-label="Close alerts log"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-900 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
              {alerts.length === 0 ? (
                <p className="text-center text-sm text-slate-500 dark:text-neutral-400 py-8">
                  No SNS alerts dispatched yet.
                </p>
              ) : (
                alerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-black p-3.5 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#1D4ED8] dark:text-blue-400">
                          {alert.trackingId}
                        </span>
                        <span className="rounded bg-orange-100 dark:bg-orange-950/60 px-2 py-0.5 text-[10px] font-bold text-[#EA580C] dark:text-[#FB923C]">
                          {(alert.channels || ['SMS', 'Email']).join(' / ')}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                        {formatDateTime(alert.timestamp)}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-[#059669] dark:text-[#34D399]">
                      Status: {alert.status}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
                      {alert.message}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
