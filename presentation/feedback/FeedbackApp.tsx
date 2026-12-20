import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  loadFeedbackContext,
  submitFeedback,
  type FeedbackContext,
} from "../../lib/feedbackSubmission";
import {
  emptyFeedbackAnswers,
  feedbackQuestions,
  type FeedbackAnswers,
} from "./feedbackQuestions";
import "./feedback.css";

const REQUIRED_MESSAGE = "這題還沒完成，請選擇最符合您感受的答案。";

function ChoiceGroup({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="feedback-choice-grid" role="radiogroup" aria-label={name}>
      {options.map((option) => {
        const selected = value === option;
        return (
          <button
            key={option}
            type="button"
            className={`feedback-choice ${selected ? "is-selected" : ""}`}
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option)}
          >
            <span>{option}</span>
            <i aria-hidden="true">{selected ? "✓" : ""}</i>
          </button>
        );
      })}
    </div>
  );
}

function ScoreGroup({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <div className="feedback-score-grid" role="radiogroup" aria-label={name}>
        {options.map((option) => {
          const selected = value === option;
          return (
            <button
              key={option}
              type="button"
              className={`feedback-score ${selected ? "is-selected" : ""}`}
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option)}
            >
              <strong>{option}</strong>
              <span>分</span>
            </button>
          );
        })}
      </div>
      <div className="feedback-score-caption" aria-hidden="true">
        <span>1 分・最不滿意</span>
        <span>5 分・最滿意</span>
      </div>
    </div>
  );
}

function MultiChoiceGroup({
  name,
  values,
  options,
  onToggle,
}: {
  name: string;
  values: string[];
  options: readonly string[];
  onToggle: (value: string) => void;
}) {
  return (
    <div className="feedback-multi-grid" aria-label={name}>
      {options.map((option) => {
        const selected = values.includes(option);
        return (
          <button
            key={option}
            type="button"
            className={`feedback-multi ${selected ? "is-selected" : ""}`}
            aria-pressed={selected}
            onClick={() => onToggle(option)}
          >
            <i aria-hidden="true">{selected ? "✓" : ""}</i>
            <span>{option}</span>
          </button>
        );
      })}
    </div>
  );
}

function FeedbackUnavailable({ message }: { message: string }) {
  return (
    <main className="feedback-page feedback-page--success">
      <section className="feedback-success-card" role="alert">
        <div className="feedback-success-mark">!</div>
        <p className="feedback-kicker">WEDDING CHAPTER</p>
        <h1>這份回饋目前無法開啟</h1>
        <p>{message}</p>
        <span>新莊典華</span>
      </section>
    </main>
  );
}

export default function FeedbackApp() {
  const params = new URLSearchParams(globalThis.location?.search ?? "");
  const token = params.get("t")?.trim() ?? "";
  const previewMode = import.meta.env.DEV && !token;

  const [answers, setAnswers] = useState<FeedbackAnswers>(emptyFeedbackAnswers);
  const [context, setContext] = useState<FeedbackContext | null>(null);
  const [loading, setLoading] = useState(!previewMode);
  const [loadError, setLoadError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    if (previewMode) return;
    if (!token) {
      setLoadError("這個連結缺少回饋識別資訊，請從官方 LINE 的活動訊息重新開啟。");
      setLoading(false);
      return;
    }

    let active = true;
    loadFeedbackContext(token)
      .then((result) => {
        if (!active) return;
        setContext(result);
        if (result.status === "COMPLETED") setSubmitted(true);
      })
      .catch(() => {
        if (active) {
          setLoadError("這個回饋連結無效、已失效，或目前暫時無法使用。請從官方 LINE 聯繫您的宴會企劃。");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [previewMode, token]);

  const errors = useMemo(
    () => ({
      q1: !answers.q1,
      q2: !answers.q2,
      q3: !answers.q3,
      q4: answers.q4.length === 0 || (answers.q4.includes("其他") && !answers.q4Other.trim()),
      q5: answers.q5.length === 0 || (answers.q5.includes("其他") && !answers.q5Other.trim()),
    }),
    [answers],
  );

  const isComplete = !Object.values(errors).some(Boolean);

  function setSingle(key: "q1" | "q2" | "q3", value: string) {
    setAnswers((current) => ({ ...current, [key]: value }));
  }

  function toggleMulti(key: "q4" | "q5", value: string) {
    setAnswers((current) => {
      const values = current[key];
      let next = values.includes(value)
        ? values.filter((item) => item !== value)
        : [...values, value];

      if (key === "q4") {
        if (value === "目前沒有特別猶豫" && !values.includes(value)) {
          next = ["目前沒有特別猶豫"];
        } else if (value !== "目前沒有特別猶豫") {
          next = next.filter((item) => item !== "目前沒有特別猶豫");
        }
      }

      return { ...current, [key]: next };
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);
    setSubmitError("");

    if (!isComplete) {
      requestAnimationFrame(() => {
        document.querySelector<HTMLElement>(".feedback-question.has-error")?.focus();
      });
      return;
    }

    if (previewMode) {
      setSubmitted(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (!token || submitting) return;

    setSubmitting(true);
    try {
      await submitFeedback(token, answers);
      setSubmitted(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setSubmitError("回饋暫時沒有成功送出，請確認網路後再試一次。您的答案仍保留在畫面上。");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="feedback-page feedback-page--success">
        <section className="feedback-success-card" aria-live="polite">
          <p className="feedback-kicker">WEDDING CHAPTER</p>
          <h1>正在準備您的回饋頁</h1>
          <p>請稍候一下。</p>
        </section>
      </main>
    );
  }

  if (loadError) return <FeedbackUnavailable message={loadError} />;

  if (submitted) {
    return (
      <main className="feedback-page feedback-page--success">
        <section className="feedback-success-card" aria-live="polite">
          <div className="feedback-success-mark">✓</div>
          <p className="feedback-kicker">WEDDING CHAPTER</p>
          <h1>謝謝您完成回饋</h1>
          <p>
            您的意見我們已經收到。
            <br />
            謝謝您今天來到新莊典華，
            <br />
            期待有機會陪你們一起完成屬於自己的婚禮。
          </p>
          <div className="feedback-reward" role="note" aria-label="回訪禮">
            <span>回訪禮</span>
            <strong>哈根達斯冰淇淋 2 杯</strong>
            {context?.serialNumber ? (
              <div className="feedback-reward-serial">
                <span>訪客編號</span>
                <strong>{context.serialNumber}</strong>
              </div>
            ) : null}
            <p>
              請截圖保存此頁面
              <br />
              下次回訪新莊典華時出示截圖即可兌換
            </p>
            <div className="feedback-reward-terms">
              <p>
                本招待券限賞廳新人本人兌換，每組限領一次，轉傳、翻拍或重複使用無效。
              </p>
              <p>兌換時請提供主要聯絡人手機末三碼供現場核對。</p>
            </div>
          </div>
          <span>新莊典華</span>
        </section>
      </main>
    );
  }

  return (
    <main className="feedback-page">
      <header className="feedback-hero">
        <p className="feedback-kicker">WEDDING CHAPTER</p>
        <h1>婚禮體驗日・活動回饋</h1>
        {context?.coupleName ? <p className="feedback-couple">{context.coupleName}</p> : null}
        <p className="feedback-intro">
          感謝您蒞臨新莊典華參觀與洽談。
          <br />
          為提供更符合您期待的宴會服務，誠摯邀請您留下本次洽談後的感受與建議。
        </p>
        <div className="feedback-time">
          {previewMode ? "本機預覽模式・不會送出資料" : "約 1 分鐘即可完成"}
        </div>
      </header>

      <form className="feedback-form" onSubmit={handleSubmit} noValidate>
        <section className="feedback-section" aria-labelledby="feedback-section-1">
          <div className="feedback-section-heading">
            <span>01</span>
            <div>
              <p>CONSULTATION</p>
              <h2 id="feedback-section-1">洽談感受</h2>
            </div>
          </div>

          {(["q1", "q2", "q3"] as const).map((key, index) => (
            <article
              key={key}
              className={`feedback-question ${attempted && errors[key] ? "has-error" : ""}`}
              tabIndex={-1}
            >
              <div className="feedback-question-title">
                <span>Q{index + 1}</span>
                <h3>{feedbackQuestions[key].title}</h3>
              </div>
              <ScoreGroup
                name={`Q${index + 1}`}
                value={answers[key]}
                options={feedbackQuestions[key].options}
                onChange={(value) => setSingle(key, value)}
              />
              {attempted && errors[key] ? <p className="feedback-error">{REQUIRED_MESSAGE}</p> : null}
            </article>
          ))}
        </section>

        <section className="feedback-section" aria-labelledby="feedback-section-2">
          <div className="feedback-section-heading">
            <span>02</span>
            <div>
              <p>YOUR THOUGHTS</p>
              <h2 id="feedback-section-2">您目前的想法</h2>
            </div>
          </div>

          <article
            className={`feedback-question ${attempted && errors.q4 ? "has-error" : ""}`}
            tabIndex={-1}
          >
            <div className="feedback-question-title">
              <span>Q4</span>
              <div>
                <h3>{feedbackQuestions.q4.title}</h3>
                <p>可複選</p>
              </div>
            </div>
            <MultiChoiceGroup
              name="Q4"
              values={answers.q4}
              options={feedbackQuestions.q4.options}
              onToggle={(value) => toggleMulti("q4", value)}
            />
            {answers.q4.includes("其他") ? (
              <label className="feedback-other">
                <span>其他原因</span>
                <input
                  value={answers.q4Other}
                  onChange={(event) =>
                    setAnswers((current) => ({ ...current, q4Other: event.target.value }))
                  }
                  placeholder="請告訴我們其他考量…"
                  maxLength={120}
                />
              </label>
            ) : null}
            {attempted && errors.q4 ? <p className="feedback-error">{REQUIRED_MESSAGE}</p> : null}
          </article>

          <article
            className={`feedback-question ${attempted && errors.q5 ? "has-error" : ""}`}
            tabIndex={-1}
          >
            <div className="feedback-question-title">
              <span>Q5</span>
              <div>
                <h3>{feedbackQuestions.q5.title}</h3>
                <p>可複選</p>
              </div>
            </div>
            <MultiChoiceGroup
              name="Q5"
              values={answers.q5}
              options={feedbackQuestions.q5.options}
              onToggle={(value) => toggleMulti("q5", value)}
            />
            {answers.q5.includes("其他") ? (
              <label className="feedback-other">
                <span>其他原因</span>
                <input
                  value={answers.q5Other}
                  onChange={(event) =>
                    setAnswers((current) => ({ ...current, q5Other: event.target.value }))
                  }
                  placeholder="想補充的好印象…"
                  maxLength={120}
                />
              </label>
            ) : null}
            {attempted && errors.q5 ? <p className="feedback-error">{REQUIRED_MESSAGE}</p> : null}
          </article>
        </section>

        <section className="feedback-section" aria-labelledby="feedback-section-3">
          <div className="feedback-section-heading">
            <span>03</span>
            <div>
              <p>ONE MORE THING</p>
              <h2 id="feedback-section-3">想對我們說的話</h2>
            </div>
          </div>

          <article className="feedback-question">
            <div className="feedback-question-title">
              <span>Q6</span>
              <div>
                <h3>{feedbackQuestions.q6.title}</h3>
                <p>選填</p>
              </div>
            </div>
            <textarea
              value={answers.q6}
              onChange={(event) =>
                setAnswers((current) => ({ ...current, q6: event.target.value }))
              }
              placeholder="歡迎留下您的想法…"
              maxLength={500}
            />
          </article>

          <article className="feedback-question">
            <div className="feedback-question-title">
              <span>Q7</span>
              <div>
                <h3>{feedbackQuestions.q7.title}</h3>
                <p>選填</p>
              </div>
            </div>
            <p className="feedback-helper">{feedbackQuestions.q7.helper}</p>
            <textarea
              value={answers.q7}
              onChange={(event) =>
                setAnswers((current) => ({ ...current, q7: event.target.value }))
              }
              placeholder="想告訴我們什麼都可以…"
              maxLength={500}
            />
          </article>
        </section>

        <footer className="feedback-submit-area">
          {attempted && !isComplete ? (
            <p className="feedback-submit-warning">還有幾題尚未完成，請確認 Q1～Q5。</p>
          ) : submitError ? (
            <p className="feedback-submit-warning">{submitError}</p>
          ) : (
            <p>Q1～Q5 為必填，Q6～Q7 可自由填寫。</p>
          )}
          <button type="submit" disabled={submitting}>
            {submitting ? "正在送出…" : "送出我的回饋"}
          </button>
          <small>您的意見僅供服務改善與後續洽談參考使用</small>
        </footer>
      </form>
    </main>
  );
}
