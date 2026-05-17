import { Download, Save } from "lucide-react";
import type { QuizTemplate } from "@/types/quiz";

interface TemplateLibraryProps {
  templates: QuizTemplate[];
  templateName: string;
  templateDescription: string;
  onTemplateNameChange: (value: string) => void;
  onTemplateDescriptionChange: (value: string) => void;
  onSaveTemplate: () => void;
  onApplyTemplate: (templateId: string) => void;
  busy: boolean;
}

export default function TemplateLibrary({
  templates,
  templateName,
  templateDescription,
  onTemplateNameChange,
  onTemplateDescriptionChange,
  onSaveTemplate,
  onApplyTemplate,
  busy,
}: TemplateLibraryProps) {
  return (
    <div className="grid gap-5 xl:grid-cols-[1.05fr_1fr]">
      <div className="glass-panel p-5 md:p-6">
        <div className="mb-5">
          <p className="t-label mb-2">Save template</p>
          <h3 className="t-heading text-2xl text-black/90">
            Reuse this quiz set later
          </h3>
        </div>

        <div className="grid gap-5">
          <label className="form-field m-0">
            <span className="form-label">Template name</span>
            <input
              className="form-input"
              value={templateName}
              placeholder="Friday finals"
              onChange={(event) => onTemplateNameChange(event.target.value)}
            />
          </label>

          <label className="form-field m-0">
            <span className="form-label">Description</span>
            <textarea
              className="quiz-textarea"
              rows={3}
              value={templateDescription}
              placeholder="A quick note about the tone, audience, or topic."
              onChange={(event) =>
                onTemplateDescriptionChange(event.target.value)
              }
            />
          </label>

          <button
            type="button"
            className="btn-primary"
            onClick={onSaveTemplate}
            disabled={busy}
          >
            <Save size={16} />
            Save template
          </button>
        </div>
      </div>

      <div className="glass-panel p-5 md:p-6">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <p className="t-label mb-2">Template library</p>
            <h3 className="t-heading text-2xl text-black/90">
              Load a saved quiz
            </h3>
          </div>
          <div className="status-pill">{templates.length} saved</div>
        </div>

        <div className="space-y-3">
          {templates.length === 0 ? (
            <div className="rounded-[24px] border border-dashed border-black/10 bg-white/30 px-5 py-6 text-sm text-black/50">
              Templates you save in Firestore will show up here for one-click
              reuse.
            </div>
          ) : (
            templates.map((template) => (
              <div
                key={template.id}
                className="rounded-[24px] border border-black/8 bg-white/35 px-5 py-4"
              >
                <div className="mb-3 flex items-start justify-between gap-4">
                  <div>
                    <p className="t-heading text-lg text-black/90">
                      {template.name}
                    </p>
                    <p className="mt-2 text-sm text-black/55">
                      {template.description || "No description provided."}
                    </p>
                  </div>
                  <div className="text-right text-xs uppercase tracking-[0.25em] text-black/35">
                    {template.questions.length} Qs
                  </div>
                </div>

                <button
                  type="button"
                  className="btn-ghost"
                  disabled={busy}
                  onClick={() => onApplyTemplate(template.id)}
                >
                  <Download size={14} />
                  Load template
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
