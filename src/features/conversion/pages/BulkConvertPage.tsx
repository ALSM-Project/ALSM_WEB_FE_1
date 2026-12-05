import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Play, CheckSquare, Square, Clock } from 'lucide-react';
import { conversionService } from '../services/conversion.service';
import { projectService } from '@/features/projects/services/project.service';
import type { Project } from '@/features/projects/types/project';
import { useBulkConvert } from '../queries/useBulkConvert';
import type { LegacyScreen } from '@/features/screens/types/screen';
import { ROUTES } from '@/shared/constants/routes';
import { Button } from '@/shared/ui/Button';
import { StatusBadge } from '@/shared/ui/Badge';
import { conversionTargetFor } from '../utils/conversionTarget';
import { saveCobolStage } from '@/features/screens/utils/cobolStage';

export const BulkConvertPage: React.FC = () => {
  const { projectId = 'proj-acme' } = useParams();
  const navigate = useNavigate();

  const [screens, setScreens] = useState<LegacyScreen[]>([]);
  const [screensLoading, setScreensLoading] = useState(true);
  const [project, setProject] = useState<Project | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [scheduleMode, setScheduleMode] = useState<'immediately' | 'later'>('immediately');
  const bulkConvert = useBulkConvert(projectId);

  // The project decides what is being converted: COBOL programs to Java, or screens to a frontend.
  useEffect(() => {
    let cancelled = false;
    Promise.resolve(projectService.getProjectById(projectId))
      .then((p) => {
        if (!cancelled) setProject(p ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [projectId]);
  const isCobol = project?.conversionType === 'COBOL_TO_JAVA';

  useEffect(() => {
    let cancelled = false;
    setScreensLoading(true);
    conversionService.getScreens(projectId).then((data) => {
      if (cancelled) return;
      setScreens(data);
      setSelectedIds(data.filter((s) => s.status !== 'Completed').map((s) => s.id));
      setScreensLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const handleToggleSelectAll = () => {
    if (selectedIds.length === screens.length) setSelectedIds([]);
    else setSelectedIds(screens.map((s) => s.id));
  };

  const handleToggleOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const target = conversionTargetFor(
    screens.filter((s) => selectedIds.includes(s.id)),
    isCobol,
  );

  const handleStartConversion = () => {
    bulkConvert.mutate(selectedIds, {
      // The list page follows the files sent here (Ready -> Processing -> Completed) on its own.
      onSuccess: () => {
        if (isCobol) {
          saveCobolStage(projectId, 'CONVERT');
          navigate(`${ROUTES.PROJECTS.SCREENS(projectId)}?stage=convert`, {
            state: { startPolling: true, screenIds: selectedIds },
          });
          return;
        }
        navigate(ROUTES.PROJECTS.SCREENS(projectId), {
          state: { startPolling: true, screenIds: selectedIds },
        });
      },
    });
  };

  return (
    <div className="space-y-6 py-2">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          {isCobol ? 'Bulk Convert Programs' : 'Bulk Convert Screens'}
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between shadow-sm">
            <button
              onClick={handleToggleSelectAll}
              disabled={screensLoading || screens.length === 0}
              className="flex items-center space-x-2 text-xs font-semibold text-slate-700 hover:text-slate-900 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {selectedIds.length === screens.length && screens.length > 0 ? (
                <CheckSquare className="w-4 h-4 text-brand-600" />
              ) : (
                <Square className="w-4 h-4 text-slate-400" />
              )}
              <span>Select All ({screens.length} screens in view)</span>
            </button>

            {selectedIds.length > 0 && (
              <span className="text-xs text-brand-600 font-semibold">
                {selectedIds.length} {isCobol ? 'programs' : 'screens'} selected
              </span>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 shadow-sm">
            {screensLoading ? (
              <div className="p-8 text-center text-sm text-slate-500">Loading screens…</div>
            ) : screens.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">{isCobol ? 'No programs available for this project.' : 'No screens available for this project.'}</div>
            ) : (
              screens.map((screen) => {
                const isSelected = selectedIds.includes(screen.id);
                return (
                  <div
                    key={screen.id}
                    onClick={() => handleToggleOne(screen.id)}
                    className={`p-4 flex items-center justify-between cursor-pointer transition-colors ${
                      isSelected ? 'bg-brand-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      {isSelected ? (
                        <CheckSquare className="w-4 h-4 text-brand-600 flex-shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 flex-shrink-0" />
                      )}
                      <div>
                        <p className="text-sm font-semibold text-slate-900 font-mono">{screen.name}</p>
                        <p className="text-xs text-slate-500 font-mono">{screen.path}</p>
                      </div>
                    </div>

                    <StatusBadge status={screen.status} />
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white border border-[#D9E2EC] rounded-2xl p-6 space-y-6 shadow-2xs">
            <h3 className="text-xs font-bold text-[#42526E] uppercase tracking-wider">Conversion Settings</h3>

            <div className="bg-[#F7F9FC] p-4 rounded-xl border border-[#D9E2EC] space-y-3 text-xs">
              <div className="flex justify-between items-start gap-4 font-medium">
                <span className="text-[#6B778C]">Target Framework</span>
                <span className="text-[#0652CC] font-bold text-right">
                  {target.framework}
                </span>
              </div>
              <div className="flex justify-between items-start gap-4 font-medium">
                <span className="text-[#6B778C]">Conversion Engine</span>
                <span className="text-[#091E42] font-semibold text-right">
                  {target.engine}
                </span>
              </div>
              <p className="text-[#0652CC] font-semibold pt-1 border-t border-[#E5EAF0]">
                {selectedIds.length} {isCobol ? 'program(s)' : 'screen(s)'} selected for bulk modernization synthesis.
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#42526E]">SCHEDULING</label>
              <div className="space-y-2 text-xs">
                <label className="flex items-center space-x-2.5 p-2.5 bg-[#F7F9FC] rounded-xl border border-[#D9E2EC] cursor-pointer hover:bg-slate-100 transition-colors">
                  <input
                    type="radio"
                    name="schedule"
                    checked={scheduleMode === 'immediately'}
                    onChange={() => setScheduleMode('immediately')}
                    className="text-[#0652CC] focus:ring-[#0652CC]"
                  />
                  <span className="text-[#091E42] font-semibold">Start immediately</span>
                </label>
                <label className="flex items-center space-x-2.5 p-2.5 bg-[#F7F9FC] rounded-xl border border-[#D9E2EC] cursor-pointer hover:bg-slate-100 transition-colors">
                  <input
                    type="radio"
                    name="schedule"
                    checked={scheduleMode === 'later'}
                    onChange={() => setScheduleMode('later')}
                    className="text-[#0652CC] focus:ring-[#0652CC]"
                  />
                  <span className="text-[#091E42] font-semibold">Schedule for later (Off-peak)</span>
                </label>
              </div>
            </div>

            <div className="flex items-center space-x-2 text-xs text-[#6B778C] pt-2 border-t border-[#E5EAF0] font-medium">
              <Clock className="w-4 h-4 text-[#0652CC]" />
              <span>Estimated total time: ~{Math.max(1, selectedIds.length * 0.5)} minutes</span>
            </div>

            <div className="space-y-2 pt-2">
              {bulkConvert.isError && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {bulkConvert.error instanceof Error
                    ? bulkConvert.error.message
                    : 'Could not start the bulk conversion. Please try again.'}
                </p>
              )}
              <Button
                onClick={handleStartConversion}
                isLoading={bulkConvert.isPending}
                disabled={selectedIds.length === 0 || screensLoading}
                className="w-full py-2.5 space-x-2 font-bold bg-[#0652CC] hover:bg-[#0655FF] text-white shadow-xs"
              >
                <Play className="w-4 h-4" />
                <span>Start Conversion ({selectedIds.length})</span>
              </Button>
              <Button
                variant="secondary"
                onClick={() => navigate(ROUTES.PROJECTS.SCREENS(projectId))}
                className="w-full text-xs font-semibold"
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
export default BulkConvertPage;
