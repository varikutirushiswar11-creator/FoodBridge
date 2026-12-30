import React, { useMemo, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  FlaskConical,
  Loader2,
  Play,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { classifyFoodImage } from '../../services/aiService';
import {
  clearPwaTrainingData,
  getPwaTrainingStats,
  trainPwaFoodSample,
} from '../../services/pwaFoodAi';
import type { AiClassificationResult, FoodCategory } from '../../types';

interface TestCaseSpec {
  id: string;
  label: string;
  expectedType: 'FOOD' | 'REJECTED' | 'UNCLEAR';
  expectedCategory?: FoodCategory;
  expectedLabelText: string;
}

const TEST_SUITE_SPECS: TestCaseSpec[] = [
  { id: 'biryani', label: 'Veg Biryani', expectedType: 'FOOD', expectedCategory: 'Biryani', expectedLabelText: 'Food detected' },
  { id: 'idli', label: 'Idli and Sambar', expectedType: 'FOOD', expectedCategory: 'Rice', expectedLabelText: 'Food detected' },
  { id: 'fruit', label: 'Fruit basket', expectedType: 'FOOD', expectedCategory: 'Fruits', expectedLabelText: 'Food detected' },
  { id: 'curry', label: 'Vegetable curry', expectedType: 'FOOD', expectedCategory: 'Curries', expectedLabelText: 'Food detected' },
  { id: 'selfie', label: 'Person selfie', expectedType: 'REJECTED', expectedLabelText: 'Rejected' },
  { id: 'dog', label: 'Dog photograph', expectedType: 'REJECTED', expectedLabelText: 'Rejected' },
  { id: 'car', label: 'Car photograph', expectedType: 'REJECTED', expectedLabelText: 'Rejected' },
  { id: 'landscape', label: 'Landscape', expectedType: 'REJECTED', expectedLabelText: 'Rejected' },
  { id: 'building', label: 'Building', expectedType: 'REJECTED', expectedLabelText: 'Rejected' },
  { id: 'empty-table', label: 'Empty table', expectedType: 'UNCLEAR', expectedLabelText: 'Rejected or unclear' },
  { id: 'blurry', label: 'Blurry food photograph', expectedType: 'UNCLEAR', expectedLabelText: 'Unclear' },
  { id: 'dark', label: 'Dark food photograph', expectedType: 'UNCLEAR', expectedLabelText: 'Unclear' },
  { id: 'screenshot', label: 'Screenshot of food', expectedType: 'UNCLEAR', expectedLabelText: 'Unclear or review' },
];

interface CaseRunResult {
  file?: File;
  result?: AiClassificationResult;
  error?: string;
  running?: boolean;
  passed?: boolean;
}

export const AdminAiTestingPage: React.FC = () => {
  const [cases, setCases] = useState<Record<string, CaseRunResult>>({});
  const [runningAll, setRunningAll] = useState(false);
  const [trainingAll, setTrainingAll] = useState(false);
  const [trainingNotice, setTrainingNotice] = useState('');
  const [trainingStats, setTrainingStats] = useState(() => getPwaTrainingStats());

  const refreshTrainingStats = () => setTrainingStats(getPwaTrainingStats());

  const evaluateCase = (spec: TestCaseSpec, res: AiClassificationResult): boolean => {
    if (spec.expectedType === 'FOOD') {
      return res.is_food && res.classification === 'FOOD_DETECTED';
    }
    if (spec.expectedType === 'REJECTED') {
      return !res.is_food && res.classification === 'NON_FOOD_IMAGE';
    }
    // UNCLEAR / LOW_QUALITY / NON_FOOD_IMAGE
    return !res.is_food || res.requires_manual_review;
  };

  const runSingle = async (spec: TestCaseSpec, file: File) => {
    setCases((prev) => ({
      ...prev,
      [spec.id]: { file, running: true },
    }));
    try {
      const res = await classifyFoodImage(file);
      const passed = evaluateCase(spec, res);
      setCases((prev) => ({
        ...prev,
        [spec.id]: { file, result: res, passed, running: false },
      }));
    } catch (err) {
      setCases((prev) => ({
        ...prev,
        [spec.id]: {
          file,
          error: err instanceof Error ? err.message : 'AI request failed',
          passed: false,
          running: false,
        },
      }));
    }
  };

  const handleFileSelect = (spec: TestCaseSpec, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void runSingle(spec, file);
  };

  const handleRunAllUploaded = async () => {
    setRunningAll(true);
    for (const spec of TEST_SUITE_SPECS) {
      const file = cases[spec.id]?.file;
      if (file) {
        await runSingle(spec, file);
      }
    }
    setRunningAll(false);
  };

  const handleTrainSingle = async (spec: TestCaseSpec, file: File) => {
    try {
      setTrainingNotice(`Training PWA AI on "${spec.label}"...`);
      await trainPwaFoodSample(
        file,
        spec.label,
        spec.expectedCategory || null,
        spec.expectedType === 'FOOD'
      );
      refreshTrainingStats();
      setTrainingNotice(`Trained PWA AI on "${spec.label}". Re-evaluating...`);
      await runSingle(spec, file);
    } catch (err) {
      setTrainingNotice(err instanceof Error ? err.message : 'Training failed.');
    }
  };

  const handleTrainAllUploaded = async () => {
    setTrainingAll(true);
    let count = 0;
    for (const spec of TEST_SUITE_SPECS) {
      const file = cases[spec.id]?.file;
      if (file && spec.expectedType !== 'UNCLEAR') {
        await trainPwaFoodSample(
          file,
          spec.label,
          spec.expectedCategory || null,
          spec.expectedType === 'FOOD'
        );
        count++;
      }
    }
    refreshTrainingStats();
    setTrainingNotice(`Trained PWA AI on ${count} labeled sample(s). Re-running evaluation...`);
    await handleRunAllUploaded();
    setTrainingAll(false);
  };

  const handleClearTraining = () => {
    clearPwaTrainingData();
    refreshTrainingStats();
    setTrainingNotice('Cleared custom PWA AI training prototypes.');
  };

  const metrics = useMemo(() => {
    const completed = TEST_SUITE_SPECS.filter((s) => cases[s.id]?.result);
    if (completed.length === 0) return null;

    let tp = 0;
    let fp = 0;
    let tn = 0;
    let fn = 0;
    let catMatch = 0;
    let catTotal = 0;
    let uncertainTotal = 0;
    let uncertainRejected = 0;

    completed.forEach((spec) => {
      const res = cases[spec.id]!.result!;
      if (spec.expectedType === 'FOOD') {
        if (res.is_food) tp++;
        else fn++;
        if (spec.expectedCategory) {
          catTotal++;
          if (res.food_category === spec.expectedCategory) catMatch++;
        }
      } else if (spec.expectedType === 'REJECTED') {
        if (!res.is_food) tn++;
        else fp++;
      } else {
        uncertainTotal++;
        if (!res.is_food) uncertainRejected++;
      }
    });

    const foodNonFoodTotal = tp + tn + fp + fn;
    const accuracy = foodNonFoodTotal ? Math.round(((tp + tn) / foodNonFoodTotal) * 100) : null;
    const fpr = fp + tn ? Math.round((fp / (fp + tn)) * 100) : null;
    const fnr = fn + tp ? Math.round((fn / (fn + tp)) * 100) : null;
    const catAcc = catTotal ? Math.round((catMatch / catTotal) * 100) : null;
    const uncertainRate = uncertainTotal
      ? Math.round((uncertainRejected / uncertainTotal) * 100)
      : null;

    return {
      testedCount: completed.length,
      accuracy,
      fpr,
      fnr,
      catAcc,
      uncertainRate,
    };
  }, [cases]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#17231B] flex items-center gap-2">
            <FlaskConical className="w-6 h-6 text-[#168A36]" />
            <span>Admin AI Recognition Test Suite</span>
          </h1>
          <p className="text-sm text-[#68746C]">
            Upload real labelled test photographs to measure two-stage AI accuracy, false positives,
            and rejection rates.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            onClick={handleTrainAllUploaded}
            disabled={trainingAll || runningAll || !Object.values(cases).some((c) => c.file)}
            className="fb-btn-secondary px-4 py-2 text-xs inline-flex items-center gap-1.5"
          >
            <Brain className="w-3.5 h-3.5 text-[#168A36]" />
            <span>{trainingAll ? 'Training...' : 'Train PWA AI on Uploaded'}</span>
          </button>
          <button
            onClick={handleRunAllUploaded}
            disabled={runningAll || trainingAll || !Object.values(cases).some((c) => c.file)}
            className="fb-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{runningAll ? 'Running...' : 'Re-run Uploaded Tests'}</span>
          </button>
        </div>
      </div>

      {/* On-Device PWA AI Status & Training Banner */}
      <div className="fb-card p-4 bg-[#F7FAF8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Brain className="w-5 h-5 text-[#168A36] shrink-0 mt-0.5" />
          <div className="text-xs">
            <p className="font-semibold text-[#17231B]">
              On-Device PWA Vision AI Active (MobileNet v2 + Transfer Learning)
            </p>
            <p className="text-[#68746C] mt-0.5">
              Trained samples: <strong>{trainingStats.total}</strong> ({trainingStats.foodCount} food,{' '}
              {trainingStats.nonFoodCount} non-food). Runs locally in your browser/PWA even when
              Supabase Edge Functions are offline.
            </p>
            {trainingNotice && (
              <p className="text-[#075C27] font-medium mt-1">{trainingNotice}</p>
            )}
          </div>
        </div>
        {trainingStats.total > 0 && (
          <button
            onClick={handleClearTraining}
            className="text-xs text-[#DC4545] hover:underline inline-flex items-center gap-1 self-start sm:self-center shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Reset Training</span>
          </button>
        )}
      </div>

      {/* Measured Metrics */}
      {metrics ? (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="fb-card p-4">
            <p className="text-[11px] font-semibold text-[#68746C] uppercase">Food / Non-Food Acc.</p>
            <p className="text-xl font-bold text-[#075C27] mt-1">
              {metrics.accuracy !== null ? `${metrics.accuracy}%` : 'N/A'}
            </p>
          </div>
          <div className="fb-card p-4">
            <p className="text-[11px] font-semibold text-[#68746C] uppercase">False Positive Rate</p>
            <p className="text-xl font-bold text-[#DC4545] mt-1">
              {metrics.fpr !== null ? `${metrics.fpr}%` : 'N/A'}
            </p>
          </div>
          <div className="fb-card p-4">
            <p className="text-[11px] font-semibold text-[#68746C] uppercase">False Negative Rate</p>
            <p className="text-xl font-bold text-[#F5A623] mt-1">
              {metrics.fnr !== null ? `${metrics.fnr}%` : 'N/A'}
            </p>
          </div>
          <div className="fb-card p-4">
            <p className="text-[11px] font-semibold text-[#68746C] uppercase">Category Accuracy</p>
            <p className="text-xl font-bold text-[#17231B] mt-1">
              {metrics.catAcc !== null ? `${metrics.catAcc}%` : 'N/A'}
            </p>
          </div>
          <div className="fb-card p-4">
            <p className="text-[11px] font-semibold text-[#68746C] uppercase">Uncertain Rejection</p>
            <p className="text-xl font-bold text-[#168A36] mt-1">
              {metrics.uncertainRate !== null ? `${metrics.uncertainRate}%` : 'N/A'}
            </p>
          </div>
        </div>
      ) : (
        <div className="fb-card p-4 bg-[#F7FAF8] text-xs text-[#68746C]">
          No test images evaluated yet. Upload actual photographs in the table below to measure real
          model performance.
        </div>
      )}

      {/* Test Cases Table */}
      <div className="fb-card overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="bg-[#F7FAF8] border-b border-[#E4EBE5] text-xs text-[#68746C] uppercase">
            <tr>
              <th className="px-4 py-3">Test Category</th>
              <th className="px-4 py-3">Expected Result</th>
              <th className="px-4 py-3">Upload Test Photo</th>
              <th className="px-4 py-3">Actual AI Output</th>
              <th className="px-4 py-3 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4EBE5]">
            {TEST_SUITE_SPECS.map((spec) => {
              const run = cases[spec.id];
              return (
                <tr key={spec.id} className="hover:bg-[#F7FAF8]">
                  <td className="px-4 py-3 font-semibold text-[#17231B]">{spec.label}</td>
                  <td className="px-4 py-3 text-[#68746C]">{spec.expectedLabelText}</td>
                  <td className="px-4 py-3">
                    <label className="fb-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{run?.file ? run.file.name.slice(0, 18) : 'Select Photo'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => handleFileSelect(spec, e)}
                        className="hidden"
                      />
                    </label>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {run?.running && (
                      <span className="inline-flex items-center gap-1 text-[#68746C]">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Evaluating...
                      </span>
                    )}
                    {run?.error && <span className="text-[#DC4545]">{run.error}</span>}
                    {run?.result && (
                      <div className="space-y-0.5">
                        <div>
                          <span className="font-semibold text-[#17231B]">
                            {run.result.classification}
                          </span>
                          {run.result.food_name && (
                            <span className="text-[#68746C]">
                              {' '}
                              — {run.result.food_name} ({run.result.food_category})
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#68746C]">
                          Engine: {run.result.source || 'pwa-ai'}
                          {run.result.visible_observations?.length > 0 &&
                            ` · ${run.result.visible_observations.slice(0, 2).join(', ')}`}
                        </div>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center justify-end gap-2">
                      {run?.file && spec.expectedType !== 'UNCLEAR' && (
                        <button
                          type="button"
                          onClick={() => void handleTrainSingle(spec, run.file!)}
                          className="fb-btn-secondary px-2.5 py-1 text-[11px] inline-flex items-center gap-1"
                          title={`Train PWA AI to recognize this image as ${spec.label}`}
                        >
                          <Brain className="w-3 h-3 text-[#168A36]" />
                          <span>Train</span>
                        </button>
                      )}
                      {run?.result &&
                        (run.passed ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#075C27]">
                            <CheckCircle2 className="w-4 h-4" /> PASS
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#DC4545]">
                            <XCircle className="w-4 h-4" /> FAIL
                          </span>
                        ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
