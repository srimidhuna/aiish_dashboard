import { useEffect, useState } from 'react';
import type { Child } from '../../types';
import { Button } from '../../components/ui/Button';
import { PatientSummaryCard } from '../../components/ui/PatientSummaryCard';
import { ChildOverviewCards } from '../../components/ui/ChildOverviewCards';
import { RiskFactorChecklist } from '../../components/forms/RiskFactorChecklist';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { screeningsService, followUpsService, mastersService, staffService } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { toast } from 'sonner';
import { X } from 'lucide-react';

interface ChildDetailsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  child: Child | null;
}

const HEARING_LOSS_DEGREES = [
  'Normal',
  'Minimal',
  'Minimal to mild',
  'Mild',
  'Mild to moderate',
  'Moderate',
  'Moderate to moderately severe',
  'Severe',
  'Severe to profound',
  'Profound',
];
const HEARING_LOSS_TYPES = ['Sensorineural', 'Conductive', 'Mixed', 'ANSD', 'AMD'];
const EAR_NOTE_PREFIXES = [
  'Right Ear Degree of Hearing Loss: ',
  'Right Ear Type of Hearing Loss: ',
  'Left Ear Degree of Hearing Loss: ',
  'Left Ear Type of Hearing Loss: ',
];
const selectClass =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary';

export function ChildDetailsDialog({ isOpen, onClose, child }: ChildDetailsDialogProps) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [provisionalDiagnosisRight, setProvisionalDiagnosisRight] = useState('');
  const [provisionalDiagnosisLeft, setProvisionalDiagnosisLeft] = useState('');
  const [recommendationTypeIds, setRecommendationTypeIds] = useState<string[]>([]);
  const [recommendationOther, setRecommendationOther] = useState('');
  const [testedBy, setTestedBy] = useState('');
  const [rightDegree, setRightDegree] = useState('');
  const [rightType, setRightType] = useState('');
  const [leftDegree, setLeftDegree] = useState('');
  const [leftType, setLeftType] = useState('');

  const { data: pastScreenings } = useQuery({
    queryKey: ['screenings', 'history', child?.id],
    queryFn: () => screeningsService.getByChildId(child!.id),
    enabled: !!child?.id && isOpen,
  });

  const { data: followUps } = useQuery({
    queryKey: ['followUps', 'child', child?.id],
    queryFn: () => followUpsService.getByChildId(child!.id),
    enabled: !!child?.id && isOpen,
  });

  const { data: recommendationTypes } = useQuery({
    queryKey: ['recommendationTypes'],
    queryFn: () => mastersService.listRecommendationTypes(),
    enabled: isOpen,
  });

  const { data: staffList = [] } = useQuery({
    queryKey: ['staff'],
    queryFn: () => staffService.list(),
    enabled: isOpen,
  });

  const latestFollowUp = followUps
    ?.slice()
    .sort((a, b) => new Date(b.scheduledDate).getTime() - new Date(a.scheduledDate).getTime())[0];

  useEffect(() => {
    if (!isOpen || !latestFollowUp) return;
    setProvisionalDiagnosisRight(latestFollowUp.provisionalDiagnosisRight || '');
    setProvisionalDiagnosisLeft(latestFollowUp.provisionalDiagnosisLeft || '');
    setRecommendationTypeIds(latestFollowUp.recommendationTypeIds || []);

    const lines = (latestFollowUp.notes || '').split('\n');
    const otherLine = lines.find((l) => l.startsWith('Other Recommendations: '));
    const testedLine = lines.find((l) => l.startsWith('Tested by: '));

    const getVal = (prefix: string) => {
      const l = lines.find((x) => x.startsWith(prefix));
      return l ? l.replace(prefix, '').trim() : '';
    };
    setRightDegree(getVal(EAR_NOTE_PREFIXES[0]));
    setRightType(getVal(EAR_NOTE_PREFIXES[1]));
    setLeftDegree(getVal(EAR_NOTE_PREFIXES[2]));
    setLeftType(getVal(EAR_NOTE_PREFIXES[3]));

    setRecommendationOther(otherLine ? otherLine.replace('Other Recommendations: ', '').trim() : '');
    if (testedLine) {
      setTestedBy(testedLine.replace('Tested by: ', '').trim());
    } else if (user && staffList.length > 0) {
      const staffRec = staffList.find((s) => s.email === user.email);
      setTestedBy(staffRec ? staffRec.fullName : '');
    } else {
      setTestedBy('');
    }
  }, [isOpen, latestFollowUp, user, staffList]);

  const toggleRecommendation = (id: string) => {
    setRecommendationTypeIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const saveDiagnosisMutation = useMutation({
    mutationFn: async () => {
      if (!latestFollowUp) return;
      const baseNotesLines = (latestFollowUp.notes || '')
        .split('\n')
        .filter(
          (l) =>
            !l.startsWith('Other Recommendations: ') &&
            !l.startsWith('Tested by: ') &&
            !EAR_NOTE_PREFIXES.some((p) => l.startsWith(p)),
        )
        .filter((l, i, arr) => !(l === '' && i === arr.length - 1));

      if (recommendationOther.trim()) {
        baseNotesLines.push(`Other Recommendations: ${recommendationOther.trim()}`);
      }
      const earValues = [rightDegree, rightType, leftDegree, leftType];
      EAR_NOTE_PREFIXES.forEach((prefix, i) => {
        if (earValues[i]) baseNotesLines.push(`${prefix}${earValues[i]}`);
      });
      if (testedBy) {
        baseNotesLines.push(`Tested by: ${testedBy}`);
      }
      const finalNotes = baseNotesLines.join('\n').trim();

      await followUpsService.update(latestFollowUp.id, {
        provisionalDiagnosisRight: provisionalDiagnosisRight.trim() || undefined,
        provisionalDiagnosisLeft: provisionalDiagnosisLeft.trim() || undefined,
        recommendationTypeIds,
        notes: finalNotes || undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['followUps'] });
      queryClient.invalidateQueries({ queryKey: ['followUps', 'child', child?.id] });
      queryClient.invalidateQueries({ queryKey: ['timeline'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] });
      toast.success('Provisional diagnosis & recommendations saved!');
    },
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { message?: string | string[] } }; message?: string };
      const msg = e?.response?.data?.message || e?.message || 'Failed to save diagnosis & recommendations.';
      toast.error(Array.isArray(msg) ? msg.join(', ') : msg);
    },
  });

  if (!isOpen || !child) return null;

  const hasRiskFactor =
    (child.riskFactorIds && child.riskFactorIds.length > 0) ||
    child.assessment?.familyHistoryHearingLoss ||
    (child.assessment?.consanguinityDegree !== undefined);

  const completedScreenings = pastScreenings
    ?.filter(s => s.status === 'completed')
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()) ?? [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-5xl rounded-xl border bg-slate-50 shadow-lg max-h-[95vh] overflow-y-auto relative flex flex-col">
        <div className="sticky top-0 z-10 flex justify-end p-2 bg-slate-50/80 backdrop-blur-sm border-b">
          <Button variant="ghost" size="sm" onClick={onClose} className="h-8 w-8 p-0 rounded-full bg-white shadow-sm border">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="p-6 space-y-6">
          <PatientSummaryCard child={child} latestScreening={pastScreenings?.[0]} />
          <ChildOverviewCards child={child} />

          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-xl border border-border bg-card p-6 shadow-sm h-fit">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold">High-Risk Register (HRR)</h2>
                {hasRiskFactor ? (
                  <span className="inline-flex items-center gap-1 font-semibold px-3 py-1 rounded-full bg-red-50 text-red-600 border border-red-200 text-sm">HRR Positive</span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-semibold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-sm">No HRR Findings</span>
                )}
              </div>
              {hasRiskFactor && (
                <div className="pt-2 border-t">
                  <RiskFactorChecklist selectedIds={child?.riskFactorIds || []} readOnly>
                    {child?.assessment?.familyHistoryHearingLoss && (
                      <div className="flex items-start space-x-3 mt-2">
                        <input type="checkbox" checked readOnly className="mt-1 h-4 w-4 shrink-0 rounded border-input text-primary focus:ring-primary opacity-70" />
                        <label className="text-sm font-medium leading-none opacity-90">Family history of early/progressive/delayed hearing loss</label>
                      </div>
                    )}
                    {child?.assessment?.consanguinityDegree !== undefined && (
                      <div className="flex items-start space-x-3 mt-2">
                        <input type="checkbox" checked readOnly className="mt-1 h-4 w-4 shrink-0 rounded border-input text-primary focus:ring-primary opacity-70" />
                        <label className="text-sm font-medium leading-none mt-1 opacity-90">
                          Consanguinity: {child.assessment.consanguinityDegree === 'first' ? '1st Degree' : child.assessment.consanguinityDegree === 'second' ? '2nd Degree' : '3rd Degree'}
                        </label>
                      </div>
                    )}
                  </RiskFactorChecklist>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
              <h2 className="text-xl font-semibold mb-4">Screening History</h2>
              {completedScreenings.length > 0 ? (
                <div className="space-y-6">
                  {completedScreenings.map((s, idx) => (
                    <div key={s.id} className="pb-4 border-b last:border-0 last:pb-0">
                      <div className="flex justify-between items-center mb-3">
                        <div>
                          <p className="font-semibold text-base">
                            {s.type === 'initial' ? 'Initial Screening' : 'Re-Screening'}
                            <span className="ml-2 text-xs font-normal text-muted-foreground">#{idx + 1}</span>
                          </p>
                          <p className="text-sm text-muted-foreground">{new Date(s.date).toLocaleDateString()}</p>
                        </div>
                        <span className={`inline-flex items-center gap-1 font-semibold px-3 py-1 rounded-full text-sm ${s.overallResult === 'pass' ? 'bg-emerald-50 text-emerald-700 border-emerald-200 border' : 'bg-red-50 text-red-600 border-red-200 border'}`}>
                          {s.overallResult?.toUpperCase() || 'REFER'}
                        </span>
                      </div>
                      <div className="bg-muted/30 rounded-lg p-4 space-y-2 text-sm">
                        {s.boaResult && (
                          <div className="flex justify-between py-1 border-b border-border/50">
                            <span className="text-muted-foreground">BOA Result:</span>
                            <span className="font-medium uppercase">{s.boaResult}</span>
                          </div>
                        )}
                        {(s.teoaeRight || s.teoaeLeft) && (
                          <div className="flex justify-between py-1 border-b border-border/50">
                            <span className="text-muted-foreground">TEOAE:</span>
                            <span className="font-medium space-x-2">
                              {s.teoaeRight && <span>R: <span className="uppercase">{s.teoaeRight}</span></span>}
                              {s.teoaeLeft && <span>L: <span className="uppercase">{s.teoaeLeft}</span></span>}
                            </span>
                          </div>
                        )}
                        {(s.dpoaeRight || s.dpoaeLeft) && (
                          <div className="flex justify-between py-1 border-b border-border/50">
                            <span className="text-muted-foreground">DPOAE:</span>
                            <span className="font-medium space-x-2">
                              {s.dpoaeRight && <span>R: <span className="uppercase">{s.dpoaeRight}</span></span>}
                              {s.dpoaeLeft && <span>L: <span className="uppercase">{s.dpoaeLeft}</span></span>}
                            </span>
                          </div>
                        )}
                        {(s.aabr1Right || s.aabr1Left) && (
                          <div className="flex justify-between py-1 border-b border-border/50">
                            <span className="text-muted-foreground">AABR — 1st Screen:</span>
                            <span className="font-medium space-x-2">
                              {s.aabr1Right && <span>R: <span className="uppercase">{s.aabr1Right}</span></span>}
                              {s.aabr1Left && <span>L: <span className="uppercase">{s.aabr1Left}</span></span>}
                            </span>
                          </div>
                        )}
                        {(s.aabr2Right || s.aabr2Left) && (
                          <div className="flex justify-between py-1 border-b border-border/50">
                            <span className="text-muted-foreground">AABR — Re-Screen:</span>
                            <span className="font-medium space-x-2">
                              {s.aabr2Right && <span>R: <span className="uppercase">{s.aabr2Right}</span></span>}
                              {s.aabr2Left && <span>L: <span className="uppercase">{s.aabr2Left}</span></span>}
                            </span>
                          </div>
                        )}
                        {s.remarks && (
                          <div className="flex justify-between py-1">
                            <span className="text-muted-foreground">Remarks:</span>
                            <span className="font-medium text-right max-w-[60%]">{s.remarks}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No completed screenings found.</p>
              )}
            </div>
          </div>

          {latestFollowUp && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/30 p-6 space-y-4">
              <h2 className="text-xl font-semibold border-b border-amber-200 pb-2">Diagnostic Evaluation Details</h2>
              <div className="grid gap-4 md:grid-cols-2 text-sm">
                {latestFollowUp.provisionalDiagnosisRight && (
                  <div className="bg-white rounded-lg p-4 border border-border shadow-sm">
                    <p className="text-muted-foreground text-xs font-medium mb-1 uppercase tracking-wide">Provisional Diagnosis — Right Ear</p>
                    <p className="font-semibold">{latestFollowUp.provisionalDiagnosisRight}</p>
                  </div>
                )}
                {latestFollowUp.provisionalDiagnosisLeft && (
                  <div className="bg-white rounded-lg p-4 border border-border shadow-sm">
                    <p className="text-muted-foreground text-xs font-medium mb-1 uppercase tracking-wide">Provisional Diagnosis — Left Ear</p>
                    <p className="font-semibold">{latestFollowUp.provisionalDiagnosisLeft}</p>
                  </div>
                )}
                {latestFollowUp.notes && (
                  <div className="bg-white rounded-lg p-4 border border-border shadow-sm md:col-span-2">
                    <p className="text-muted-foreground text-xs font-medium mb-1 uppercase tracking-wide">Clinical Notes / Recommendations</p>
                    <p className="font-medium whitespace-pre-line">{latestFollowUp.notes}</p>
                  </div>
                )}
                <div className="bg-white rounded-lg p-4 border border-border shadow-sm">
                  <p className="text-muted-foreground text-xs font-medium mb-1 uppercase tracking-wide">Follow-up Scheduled Date</p>
                  <p className="font-semibold">{new Date(latestFollowUp.scheduledDate).toLocaleDateString()}</p>
                </div>
                <div className="bg-white rounded-lg p-4 border border-border shadow-sm">
                  <p className="text-muted-foreground text-xs font-medium mb-1 uppercase tracking-wide">Follow-up Status</p>
                  <p className="font-semibold capitalize">{latestFollowUp.status.replace(/_/g, ' ')}</p>
                </div>
              </div>
            </div>
          )}

          {latestFollowUp && (
            <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-5">
              <h2 className="text-xl font-semibold border-b border-border pb-2 text-foreground">
                Provisional Diagnosis &amp; Recommendations
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Provisional Diagnosis : Right Ear</label>
                  <input
                    type="text"
                    value={provisionalDiagnosisRight}
                    onChange={(e) => setProvisionalDiagnosisRight(e.target.value)}
                    placeholder="Enter diagnosis for right ear"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Provisional Diagnosis : Left Ear</label>
                  <input
                    type="text"
                    value={provisionalDiagnosisLeft}
                    onChange={(e) => setProvisionalDiagnosisLeft(e.target.value)}
                    placeholder="Enter diagnosis for left ear"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Degree of Hearing Loss : Right Ear</label>
                  <select value={rightDegree} onChange={(e) => setRightDegree(e.target.value)} className={selectClass}>
                    <option value="">-- Select Degree --</option>
                    {HEARING_LOSS_DEGREES.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Degree of Hearing Loss : Left Ear</label>
                  <select value={leftDegree} onChange={(e) => setLeftDegree(e.target.value)} className={selectClass}>
                    <option value="">-- Select Degree --</option>
                    {HEARING_LOSS_DEGREES.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Type of Hearing Loss : Right Ear</label>
                  <select value={rightType} onChange={(e) => setRightType(e.target.value)} className={selectClass}>
                    <option value="">-- Select Type --</option>
                    {HEARING_LOSS_TYPES.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Type of Hearing Loss : Left Ear</label>
                  <select value={leftType} onChange={(e) => setLeftType(e.target.value)} className={selectClass}>
                    <option value="">-- Select Type --</option>
                    {HEARING_LOSS_TYPES.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="text-sm font-medium block">Recommendation</label>
                <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                  {recommendationTypes?.map((rec) => (
                    <label
                      key={rec.id}
                      className="flex items-center space-x-2 text-sm cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        checked={recommendationTypeIds.includes(rec.id)}
                        onChange={() => toggleRecommendation(rec.id)}
                        className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary accent-primary"
                      />
                      <span className="font-medium text-foreground">{rec.label}</span>
                    </label>
                  ))}
                </div>

                <div className="pt-2">
                  <label className="text-sm font-medium">Others (Specify)</label>
                  <input
                    type="text"
                    value={recommendationOther}
                    onChange={(e) => setRecommendationOther(e.target.value)}
                    placeholder="Specify other recommendations"
                    className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-border flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1.5 w-full sm:max-w-xs">
                  <label className="text-sm font-medium">Tested By</label>
                  <select
                    value={testedBy}
                    onChange={(e) => setTestedBy(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="">-- Select Staff --</option>
                    {staffList
                      .filter((s) => s.status !== 'deleted')
                      .map((s) => (
                        <option key={s.id} value={s.fullName}>
                          {s.employeeId} — {s.fullName}
                        </option>
                      ))}
                  </select>
                </div>

                <Button
                  type="button"
                  onClick={() => saveDiagnosisMutation.mutate()}
                  disabled={saveDiagnosisMutation.isPending}
                >
                  {saveDiagnosisMutation.isPending ? 'Saving...' : 'Save Diagnosis & Recommendations'}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
