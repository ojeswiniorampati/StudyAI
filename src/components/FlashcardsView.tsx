import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2, RotateCcw, Shuffle, Trash2 } from 'lucide-react';
import type { Flashcard, StudyMaterial } from '../lib/types';

interface FlashcardsViewProps {
  materials: StudyMaterial[];
  flashcards: Flashcard[];
  initialMaterialId?: string | null;
  onGenerateFlashcards: (material: StudyMaterial, count: number) => Promise<void>;
  onRateCard: (card: Flashcard, mastery: 'new' | 'learning' | 'mastered') => Promise<void>;
  onDeleteCard: (card: Flashcard) => Promise<void>;
}

export function FlashcardsView({
  materials,
  flashcards,
  initialMaterialId,
  onGenerateFlashcards,
  onRateCard,
  onDeleteCard,
}: FlashcardsViewProps) {
  const [materialFilter, setMaterialFilter] = useState<string>(initialMaterialId || 'all');
  const [masteryFilter, setMasteryFilter] = useState<'all' | 'new' | 'learning' | 'mastered'>('all');
  const [genMaterialId, setGenMaterialId] = useState<string>(
    initialMaterialId || materials[0]?.id || '',
  );
  const [genCount, setGenCount] = useState<number>(8);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [shuffledIds, setShuffledIds] = useState<string[] | null>(null);

  useEffect(() => {
    if (initialMaterialId) {
      setMaterialFilter(initialMaterialId);
      setGenMaterialId(initialMaterialId);
    }
  }, [initialMaterialId]);

  useEffect(() => {
    if (!genMaterialId && materials[0]) {
      setGenMaterialId(materials[0].id);
    }
  }, [materials, genMaterialId]);

  const filteredBase = flashcards.filter((c) => {
    if (materialFilter !== 'all' && c.materialId !== materialFilter) return false;
    if (masteryFilter !== 'all' && c.mastery !== masteryFilter) return false;
    return true;
  });

  const deck = shuffledIds
    ? [...filteredBase].sort((a, b) => {
        const ai = shuffledIds.indexOf(a.id);
        const bi = shuffledIds.indexOf(b.id);
        return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
      })
    : filteredBase;

  const safeIndex = deck.length > 0 ? currentIndex % deck.length : 0;
  const activeCard = deck[safeIndex] || null;

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (!activeCard) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === 'ArrowRight') {
        setFlipped(false);
        setCurrentIndex((i) => i + 1);
      } else if (e.key === 'ArrowLeft') {
        setFlipped(false);
        setCurrentIndex((i) => (i - 1 + deck.length) % Math.max(1, deck.length));
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeCard, deck.length]);

  async function handleGenerate() {
    const mat = materials.find((m) => m.id === genMaterialId);
    if (!mat) return;
    setGenError(null);
    setGenerating(true);
    try {
      await onGenerateFlashcards(mat, genCount);
      setMaterialFilter(mat.id);
      setCurrentIndex(0);
      setFlipped(false);
      setShuffledIds(null);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Failed to generate flashcards.');
    } finally {
      setGenerating(false);
    }
  }

  function handleShuffle() {
    const copy = filteredBase.map((c) => c.id);
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setShuffledIds(copy);
    setCurrentIndex(0);
    setFlipped(false);
  }

  async function handleRate(level: 'new' | 'learning' | 'mastered') {
    if (!activeCard) return;
    await onRateCard(activeCard, level);
    setFlipped(false);
    if (deck.length > 1) {
      setCurrentIndex((i) => (i + 1) % deck.length);
    }
  }

  const masteredTotal = flashcards.filter((c) => c.mastery === 'mastered').length;
  const learningTotal = flashcards.filter((c) => c.mastery === 'learning').length;
  const newTotal = flashcards.filter((c) => c.mastery === 'new').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Flashcards
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
            {flashcards.length} total · {masteredTotal} mastered · {learningTotal} learning · {newTotal} new
          </p>
        </div>
      </div>

      {/* Generator toolbar */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="grid sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-6">
            <label htmlFor="fc-material" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Source material
            </label>
            <select
              id="fc-material"
              value={genMaterialId}
              onChange={(e) => setGenMaterialId(e.target.value)}
              disabled={materials.length === 0}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              {materials.length === 0 ? (
                <option value="">Upload a study material first</option>
              ) : (
                materials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title} ({m.subject})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="fc-count" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Deck size
            </label>
            <select
              id="fc-count"
              value={genCount}
              onChange={(e) => setGenCount(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value={5}>5 cards</option>
              <option value={8}>8 cards</option>
              <option value={12}>12 cards</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={generating || materials.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {generating && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{generating ? 'Generating...' : 'Generate Deck'}</span>
            </button>
          </div>
        </div>
        {genError && (
          <p className="mt-3 text-xs text-red-700 dark:text-red-400" role="alert">
            {genError}
          </p>
        )}
      </section>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
          {(['all', 'new', 'learning', 'mastered'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => {
                setMasteryFilter(status);
                setCurrentIndex(0);
                setFlipped(false);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                masteryFilter === status
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Filter by material"
            value={materialFilter}
            onChange={(e) => {
              setMaterialFilter(e.target.value);
              setCurrentIndex(0);
              setFlipped(false);
            }}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
          >
            <option value="all">All materials</option>
            {materials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleShuffle}
            disabled={deck.length < 2}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Shuffle</span>
          </button>
        </div>
      </div>

      {/* Active Study Stage */}
      {!activeCard ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {flashcards.length === 0
              ? 'No flashcards yet. Select a study material above and click Generate Deck.'
              : 'No flashcards match your current filters.'}
          </p>
        </div>
      ) : (
        <div className="max-w-3xl mx-auto space-y-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              {activeCard.subject} · {activeCard.topic} · {activeCard.difficulty}
            </span>
            <span className="font-mono tabular-nums">
              Card {safeIndex + 1} / {deck.length}
            </span>
          </div>

          <div className="flip-stage">
            <div
              role="button"
              tabIndex={0}
              onClick={() => setFlipped((f) => !f)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setFlipped((f) => !f);
              }}
              aria-label="Flip flashcard"
              className={`flip-card relative w-full min-h-[270px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-xl ${
                flipped ? 'is-flipped' : ''
              }`}
            >
              {/* Front */}
              <div className="flip-face absolute inset-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 flex flex-col justify-between">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Question</span>
                  <span className="capitalize">Status: {activeCard.mastery}</span>
                </div>
                <p className="font-display text-xl sm:text-2xl font-medium text-slate-900 dark:text-slate-50 leading-snug text-center my-auto py-4">
                  {activeCard.front}
                </p>
                <p className="text-xs text-slate-400 dark:text-slate-500 text-center">
                  Click card or press Space to reveal answer
                </p>
              </div>

              {/* Back */}
              <div className="flip-face flip-back absolute inset-0 bg-slate-900 dark:bg-slate-800 text-slate-50 border border-slate-800 dark:border-slate-700 rounded-xl p-8 flex flex-col justify-between">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>Answer</span>
                  <span className="font-mono tabular-nums">Reviewed {activeCard.reviewCount}×</span>
                </div>
                <p className="text-base sm:text-lg leading-relaxed text-center my-auto py-4">
                  {activeCard.back}
                </p>
                <p className="text-xs text-slate-400 text-center">
                  Rate your recall below to update mastery
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setFlipped(false);
                  setCurrentIndex((i) => (i - 1 + deck.length) % deck.length);
                }}
                className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Previous card"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{flipped ? 'Show Question' : 'Reveal Answer'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFlipped(false);
                  setCurrentIndex((i) => (i + 1) % deck.length);
                }}
                className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Next card"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleRate('new')}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer whitespace-nowrap shrink-0"
              >
                Again
              </button>
              <button
                type="button"
                onClick={() => void handleRate('learning')}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer whitespace-nowrap shrink-0"
              >
                Still Learning
              </button>
              <button
                type="button"
                onClick={() => void handleRate('mastered')}
                className="px-3.5 py-2 text-xs font-medium rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer whitespace-nowrap shrink-0"
              >
                Mastered
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Deck Table */}
      {deck.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Cards in view</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 text-left">
                  <th className="px-6 py-3 font-medium">Question</th>
                  <th className="px-4 py-3 font-medium">Topic</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Reviews</th>
                  <th className="px-6 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {deck.map((card, idx) => (
                  <tr
                    key={card.id}
                    className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 ${
                      idx === safeIndex ? 'bg-blue-50/40 dark:bg-blue-950/30' : ''
                    }`}
                  >
                    <td className="px-6 py-3 max-w-md">
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentIndex(idx);
                          setFlipped(false);
                        }}
                        className="text-left text-slate-900 dark:text-slate-100 hover:text-blue-700 dark:hover:text-blue-400 truncate block w-full cursor-pointer"
                      >
                        {card.front}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {card.topic}
                    </td>
                    <td className="px-4 py-3 text-xs capitalize whitespace-nowrap">
                      <span
                        className={
                          card.mastery === 'mastered'
                            ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                            : card.mastery === 'learning'
                              ? 'text-amber-700 dark:text-amber-400 font-medium'
                              : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        {card.mastery}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-mono tabular-nums text-right text-slate-600 dark:text-slate-400">
                      {card.reviewCount}
                    </td>
                    <td className="px-6 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void onDeleteCard(card)}
                        aria-label="Delete flashcard"
                        className="p-1.5 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
