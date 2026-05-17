import { GripVertical, Plus, Trash2 } from "lucide-react";
import type { QuizQuestion } from "@/types/quiz";

interface QuestionEditorProps {
  questions: QuizQuestion[];
  onChange: (questions: QuizQuestion[]) => void;
}

function createBlankQuestion(nextIndex: number): QuizQuestion {
  return {
    id: `question-${nextIndex}`,
    prompt: "",
    options: ["", "", "", ""],
    correctAnswer: 0,
    durationSec: 20,
  };
}

export default function QuestionEditor({
  questions,
  onChange,
}: QuestionEditorProps) {
  function updateQuestion(
    index: number,
    updater: (question: QuizQuestion) => QuizQuestion,
  ) {
    onChange(
      questions.map((question, questionIndex) =>
        questionIndex === index ? updater(question) : question,
      ),
    );
  }

  function addQuestion() {
    onChange([...questions, createBlankQuestion(questions.length + 1)]);
  }

  function removeQuestion(index: number) {
    if (questions.length === 1) {
      return;
    }

    onChange(questions.filter((_, questionIndex) => questionIndex !== index));
  }

  return (
    <div className="space-y-5">
      {questions.map((question, index) => (
        <div key={question.id} className="glass-panel p-5 md:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-black/8 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-black/10 bg-white/50">
                <GripVertical size={16} className="text-black/45" />
              </div>
              <div>
                <p className="t-label">Question {index + 1}</p>
                <p className="text-sm text-black/50">
                  Edit the prompt, answers, and timer.
                </p>
              </div>
            </div>

            <button
              type="button"
              className="btn-ghost"
              onClick={() => removeQuestion(index)}
              disabled={questions.length === 1}
            >
              <Trash2 size={14} />
              Remove
            </button>
          </div>

          <div className="grid gap-5">
            <label className="form-field m-0">
              <span className="form-label">Prompt</span>
              <textarea
                className="quiz-textarea"
                value={question.prompt}
                rows={3}
                placeholder="Ask something brilliant..."
                onChange={(event) =>
                  updateQuestion(index, (current) => ({
                    ...current,
                    prompt: event.target.value,
                  }))
                }
              />
            </label>

            <div className="grid gap-4 md:grid-cols-2">
              {question.options.map((option, optionIndex) => (
                <label key={`${question.id}-${optionIndex}`} className="option-editor">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="t-label">Option {optionIndex + 1}</span>
                    <button
                      type="button"
                      className={`answer-toggle ${
                        question.correctAnswer === optionIndex ? "active" : ""
                      }`}
                      onClick={() =>
                        updateQuestion(index, (current) => ({
                          ...current,
                          correctAnswer: optionIndex,
                        }))
                      }
                    >
                      {question.correctAnswer === optionIndex
                        ? "Correct answer"
                        : "Mark correct"}
                    </button>
                  </div>
                  <input
                    className="form-input"
                    value={option}
                    placeholder={`Choice ${optionIndex + 1}`}
                    onChange={(event) =>
                      updateQuestion(index, (current) => ({
                        ...current,
                        options: current.options.map((entry, entryIndex) =>
                          entryIndex === optionIndex ? event.target.value : entry,
                        ),
                      }))
                    }
                  />
                </label>
              ))}
            </div>

            <div className="grid gap-4 md:grid-cols-[160px_1fr]">
              <label className="form-field m-0">
                <span className="form-label">Timer (sec)</span>
                <input
                  className="form-input"
                  type="number"
                  min={5}
                  max={120}
                  value={question.durationSec}
                  onChange={(event) =>
                    updateQuestion(index, (current) => ({
                      ...current,
                      durationSec: Number(event.target.value) || 20,
                    }))
                  }
                />
              </label>

              <div className="rounded-[28px] border border-dashed border-black/10 bg-white/35 px-5 py-4 text-sm text-black/50">
                Scoring uses a 100-point base plus a speed bonus. Faster correct
                answers climb the leaderboard more quickly.
              </div>
            </div>
          </div>
        </div>
      ))}

      <button type="button" className="btn-ghost" onClick={addQuestion}>
        <Plus size={14} />
        Add question
      </button>
    </div>
  );
}
