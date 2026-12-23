import { useState, type ChangeEvent, type FormEvent } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { BookOpen, Edit3, FileText, Layers, Loader2, Trash2, Upload, X } from 'lucide-react';
import type { StudyMaterial } from '../lib/types';

interface MaterialsViewProps {
  materials: StudyMaterial[];
  onProcessMaterial: (payload: {
    title?: string;
    subject?: string;
    rawText?: string;
    fileBase64?: string;
    fileMimeType?: string;
    fileName?: string;
    sourceType: 'text' | 'file' | 'pdf';
  }) => Promise<string | null>;
  onUpdateMaterial: (
    materialId: string,
    updates: {
      title: string;
      subject: string;
      summary: string;
      keyConcepts: string[];
      weakTopics: string[];
    },
  ) => Promise<void>;
  onDeleteMaterial: (material: StudyMaterial) => Promise<void>;
  onGenerateFlashcardsFrom: (material: StudyMaterial) => void;
  onGenerateQuizFrom: (material: StudyMaterial) => void;
}

const ACCEPTED_TYPES = '.txt,.md,.csv,.pdf,.png,.jpg,.jpeg,.webp';

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export function MaterialsView({
  materials,
  onProcessMaterial,
  onUpdateMaterial,
  onDeleteMaterial,
  onGenerateFlashcardsFrom,
  onGenerateQuizFrom,
}: MaterialsViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(materials[0]?.id ?? null);
  const [showAddForm, setShowAddForm] = useState(materials.length === 0);
  const [search, setSearch] = useState('');

  // Upload / input form state
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [rawText, setRawText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [processing, setProcessing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Edit summary state
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editConcepts, setEditConcepts] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const filtered = materials.filter((m) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      m.title.toLowerCase().includes(q) ||
      m.subject.toLowerCase().includes(q) ||
      m.keyConcepts.some((c) => c.toLowerCase().includes(q))
    );
  });

  const activeMaterial =
    materials.find((m) => m.id === selectedId) || filtered[0] || materials[0] || null;

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] || null;
    setFormError(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFormError('Please choose a file smaller than 10 MB.');
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    }
    if (
      file.type.startsWith('text/') ||
      /\.(txt|md|csv)$/i.test(file.name)
    ) {
      const text = await file.text();
      setRawText(text.slice(0, 45000));
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!rawText.trim() && !selectedFile) {
      setFormError('Paste your study notes or attach a PDF, image, or text document.');
      return;
    }

    setProcessing(true);
    try {
      const isBinary =
        selectedFile &&
        (selectedFile.type === 'application/pdf' ||
          selectedFile.type.startsWith('image/') ||
          /\.(pdf|png|jpe?g|webp)$/i.test(selectedFile.name));

      const newId = await onProcessMaterial({
        title: title.trim() || undefined,
        subject: subject.trim() || undefined,
        rawText: isBinary ? undefined : rawText.trim(),
        fileBase64: isBinary && selectedFile ? await fileToBase64(selectedFile) : undefined,
        fileMimeType:
          isBinary && selectedFile
            ? selectedFile.type || (selectedFile.name.endsWith('.pdf') ? 'application/pdf' : 'image/png')
            : undefined,
        fileName: selectedFile?.name || '',
        sourceType: isBinary
          ? selectedFile?.type === 'application/pdf' || selectedFile?.name.endsWith('.pdf')
            ? 'pdf'
            : 'file'
          : selectedFile
            ? 'file'
            : 'text',
      });

      if (newId) {
        setSelectedId(newId);
        setTitle('');
        setSubject('');
        setRawText('');
        setSelectedFile(null);
        setShowAddForm(false);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to process study material.');
    } finally {
      setProcessing(false);
    }
  }

  function startEdit(mat: StudyMaterial) {
    setEditTitle(mat.title);
    setEditSubject(mat.subject);
    setEditSummary(mat.summary);
    setEditConcepts(mat.keyConcepts.join(', '));
    setEditing(true);
  }

  async function saveEdit(e: FormEvent) {
    e.preventDefault();
    if (!activeMaterial) return;
    setSavingEdit(true);
    try {
      await onUpdateMaterial(activeMaterial.id, {
        title: editTitle,
        subject: editSubject,
        summary: editSummary,
        keyConcepts: editConcepts.split(',').map((s) => s.trim()).filter(Boolean),
        weakTopics: activeMaterial.weakTopics,
      });
      setEditing(false);
    } finally {
      setSavingEdit(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Study Materials
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Upload PDFs, lecture slides, images, or notes to extract structured summaries and key concepts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {showAddForm ? <X className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
          <span>{showAddForm ? 'Close Upload Form' : 'Upload Material'}</span>
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
        >
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="mat-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Title (optional)
              </label>
              <input
                id="mat-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={140}
                placeholder="e.g., Operating Systems — Virtual Memory"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label htmlFor="mat-subject" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Subject (optional)
              </label>
              <input
                id="mat-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={80}
                placeholder="e.g., Computer Science"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div>
            <label htmlFor="mat-file" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Attach document (.pdf, .txt, .md, .csv, or image)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <input
                id="mat-file"
                type="file"
                accept={ACCEPTED_TYPES}
                onChange={(e) => void handleFileChange(e)}
                className="text-xs text-slate-600 dark:text-slate-400 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border file:border-slate-300 dark:file:border-slate-700 file:text-xs file:font-medium file:bg-slate-50 dark:file:bg-slate-800 file:text-slate-800 dark:file:text-slate-200 hover:file:bg-slate-100 dark:hover:file:bg-slate-700 file:cursor-pointer"
              />
              {selectedFile && (
                <button
                  type="button"
                  onClick={() => setSelectedFile(null)}
                  className="text-xs text-slate-500 hover:text-red-600 cursor-pointer"
                >
                  Remove {selectedFile.name}
                </button>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="mat-text" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Or paste lecture notes / textbook excerpt
            </label>
            <textarea
              id="mat-text"
              rows={7}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste definitions, chapter notes, formulas, or reading excerpts here..."
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600 leading-relaxed"
            />
          </div>

          {formError && (
            <p className="text-sm text-red-700 dark:text-red-400" role="alert">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={processing}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {processing && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{processing ? 'Processing & Summarizing...' : 'Process & Summarize'}</span>
            </button>
          </div>
        </form>
      )}

      {materials.length === 0 && !showAddForm ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden grid md:grid-cols-12 items-stretch">
          <div className="md:col-span-5 min-h-[220px] bg-slate-100 dark:bg-slate-800">
            <img
              src="/src/assets/images/empty_materials_1798030018920.jpg"
              alt="Neatly stacked index cards, notebooks, and reading glasses"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="md:col-span-7 p-8 flex flex-col justify-center">
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
              Your study library is empty
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md">
              Upload your first lecture handout, chapter PDF, or pasted notes to unlock structured summaries, flashcard decks, and diagnostic quizzes.
            </p>
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="mt-5 self-start px-4 py-2.5 text-sm font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 transition-colors cursor-pointer"
            >
              Upload First Material
            </button>
          </div>
        </div>
      ) : materials.length > 0 ? (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Library List */}
          <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, subject, or concept..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />

            {filtered.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No matching materials found.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((mat) => {
                  const isActive = activeMaterial?.id === mat.id;
                  return (
                    <li key={mat.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(mat.id);
                          setEditing(false);
                        }}
                        className={`w-full text-left py-3 px-2.5 rounded-lg transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-blue-50/80 dark:bg-blue-950/50'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <p
                          className={`text-sm font-medium truncate ${
                            isActive
                              ? 'text-blue-800 dark:text-blue-300'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {mat.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {mat.subject} · <span className="tabular-nums">{mat.flashcardCount} cards</span> ·{' '}
                          <span className="tabular-nums">{mat.quizCount} quizzes</span>
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>

          {/* Material Reader */}
          {activeMaterial && (
            <article className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
              {editing ? (
                <form onSubmit={saveEdit} className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      required
                      maxLength={140}
                      className="px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                    <input
                      type="text"
                      value={editSubject}
                      onChange={(e) => setEditSubject(e.target.value)}
                      required
                      maxLength={80}
                      className="px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <input
                    type="text"
                    value={editConcepts}
                    onChange={(e) => setEditConcepts(e.target.value)}
                    placeholder="Comma-separated key concepts"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  <textarea
                    rows={12}
                    value={editSummary}
                    onChange={(e) => setEditSummary(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingEdit}
                      className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                    >
                      {savingEdit ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <header className="border-b border-slate-100 dark:border-slate-800 pb-5">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {activeMaterial.subject} · {activeMaterial.sourceType.toUpperCase()}
                      {activeMaterial.fileName ? ` · ${activeMaterial.fileName}` : ''} ·{' '}
                      <span className="font-mono tabular-nums">{activeMaterial.wordCount} words</span>
                    </p>
                    <h2 className="mt-2 font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">
                      {activeMaterial.title}
                    </h2>

                    <div className="mt-4 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onGenerateFlashcardsFrom(activeMaterial)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span>Generate Flashcards</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onGenerateQuizFrom(activeMaterial)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Create Quiz</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(activeMaterial)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit Summary</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteMaterial(activeMaterial)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer ml-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </header>

                  {(activeMaterial.keyConcepts.length > 0 || activeMaterial.weakTopics.length > 0) && (
                    <div className="grid sm:grid-cols-2 gap-6 pb-5 border-b border-slate-100 dark:border-slate-800">
                      <div>
                        <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                          Key Concepts
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                          {activeMaterial.keyConcepts.join(' · ') || 'None extracted'}
                        </p>
                      </div>
                      <div>
                        <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                          Focus Topics for Review
                        </h3>
                        <p className="text-sm text-amber-800 dark:text-amber-400 leading-relaxed">
                          {activeMaterial.weakTopics.join(' · ') || 'No weak topics flagged yet'}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="study-prose text-sm text-slate-800 dark:text-slate-200 max-w-none">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {activeMaterial.summary}
                    </ReactMarkdown>
                  </div>

                  <details className="pt-4 border-t border-slate-100 dark:border-slate-800">
                    <summary className="text-xs font-medium text-slate-600 dark:text-slate-400 cursor-pointer hover:text-slate-900 dark:hover:text-slate-200 inline-flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>View extracted source text</span>
                    </summary>
                    <pre className="mt-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-700 dark:text-slate-300 whitespace-pre-wrap max-h-72 overflow-y-auto">
                      {activeMaterial.contentPreview}
                    </pre>
                  </details>
                </>
              )}
            </article>
          )}
        </div>
      ) : null}
    </div>
  );
}
