"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useTranslations } from "next-intl";

interface DiffCommentWidgetProps {
  onSubmit: (text: string) => void;
  onCancel: () => void;
  initialText?: string;
}

/**
 * 인라인 코멘트 입력 위젯.
 * diff 뷰에서 라인을 클릭하면 해당 라인 아래에 표시된다.
 */
export default function DiffCommentWidget({
  onSubmit,
  onCancel,
  initialText = "",
}: DiffCommentWidgetProps) {
  const t = useTranslations("diffView");
  const [text, setText] = useState(initialText);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  /** 위젯이 열리면 textarea에 포커스한다 */
  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  const handleSubmit = useCallback(() => {
    const trimmed = text.trim();
    if (trimmed) {
      onSubmit(trimmed);
      setText("");
    }
  }, [text, onSubmit]);

  /** Ctrl/Cmd+Enter로 제출, Escape로 취소 */
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        handleSubmit();
      } else if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
      }
    },
    [handleSubmit, onCancel],
  );

  return (
    <div className="border border-border-default rounded-md bg-bg-surface shadow-md mx-2 my-1">
      <textarea
        ref={textareaRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={t("commentPlaceholder")}
        rows={3}
        className="w-full p-3 text-sm text-text-primary bg-bg-page border-b border-border-default rounded-t-md resize-none focus:outline-none focus:ring-1 focus:ring-brand-primary font-mono"
      />
      <div className="flex items-center justify-between px-3 py-2">
        <span className="text-[10px] text-text-muted">
          {t("commentShortcut")}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1 text-xs text-text-secondary hover:text-text-primary transition-colors"
          >
            {t("commentCancel")}
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!text.trim()}
            className="px-3 py-1 text-xs font-medium text-white bg-brand-primary hover:bg-brand-primary/90 disabled:opacity-40 disabled:cursor-not-allowed rounded transition-colors"
          >
            {t("commentAdd")}
          </button>
        </div>
      </div>
    </div>
  );
}
