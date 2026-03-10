"use client";

import { useState, useCallback } from "react";
import { useTranslations } from "next-intl";
import type { DiffCommentData } from "@/app/actions/diffComments";

interface DiffCommentDisplayProps {
  comment: DiffCommentData;
  onUpdate: (commentId: string, text: string) => void;
  onDelete: (commentId: string) => void;
}

/**
 * 저장된 인라인 코멘트를 표시하는 컴포넌트.
 * 인라인 편집과 삭제 기능을 제공한다.
 */
export default function DiffCommentDisplay({
  comment,
  onUpdate,
  onDelete,
}: DiffCommentDisplayProps) {
  const t = useTranslations("diffView");
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(comment.text);

  const handleSave = useCallback(() => {
    const trimmed = editText.trim();
    if (trimmed && trimmed !== comment.text) {
      onUpdate(comment.id, trimmed);
    }
    setIsEditing(false);
  }, [editText, comment, onUpdate]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        handleSave();
      } else if (e.key === "Escape") {
        e.preventDefault();
        setEditText(comment.text);
        setIsEditing(false);
      }
    },
    [handleSave, comment.text],
  );

  const timeAgo = formatTimeAgo(comment.createdAt);

  return (
    <div className="border border-border-default rounded-md bg-bg-surface mx-2 my-1 group">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-border-default bg-bg-page/50">
        <div className="flex items-center gap-2">
          {/* 코멘트 아이콘 */}
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="currentColor"
            className="text-brand-primary shrink-0"
          >
            <path d="M1 2.75C1 1.784 1.784 1 2.75 1h10.5c.966 0 1.75.784 1.75 1.75v7.5A1.75 1.75 0 0113.25 12H9.06l-2.573 2.573A1.458 1.458 0 014 13.543V12H2.75A1.75 1.75 0 011 10.25v-7.5z" />
          </svg>
          <span className="text-[10px] text-text-muted">{timeAgo}</span>
        </div>
        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="p-1 text-text-muted hover:text-text-primary transition-colors"
            title={t("commentEdit")}
          >
            <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor">
              <path d="M11.013 1.427a1.75 1.75 0 012.474 0l1.086 1.086a1.75 1.75 0 010 2.474l-8.61 8.61c-.21.21-.47.364-.756.445l-3.251.93a.75.75 0 01-.927-.928l.929-3.25c.081-.286.235-.547.445-.758l8.61-8.61z" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => onDelete(comment.id)}
            className="p-1 text-text-muted hover:text-red-500 transition-colors"
            title={t("commentDelete")}
          >
            <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor">
              <path d="M11 1.75V3h2.25a.75.75 0 010 1.5H2.75a.75.75 0 010-1.5H5V1.75C5 .784 5.784 0 6.75 0h2.5C10.216 0 11 .784 11 1.75zM4.496 6.675l.66 6.6a.25.25 0 00.249.225h5.19a.25.25 0 00.249-.225l.66-6.6a.75.75 0 011.492.149l-.66 6.6A1.75 1.75 0 0110.595 15H5.405a1.75 1.75 0 01-1.741-1.575l-.66-6.6a.75.75 0 111.492-.15zM6.5 1.75V3h3V1.75a.25.25 0 00-.25-.25h-2.5a.25.25 0 00-.25.25z" />
            </svg>
          </button>
        </div>
      </div>

      {isEditing ? (
        <div className="p-2">
          <textarea
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={3}
            className="w-full p-2 text-sm text-text-primary bg-bg-page border border-border-default rounded resize-none focus:outline-none focus:ring-1 focus:ring-brand-primary font-mono"
            autoFocus
          />
          <div className="flex justify-end gap-2 mt-1">
            <button
              type="button"
              onClick={() => {
                setEditText(comment.text);
                setIsEditing(false);
              }}
              className="px-2 py-1 text-xs text-text-secondary hover:text-text-primary"
            >
              {t("commentCancel")}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!editText.trim()}
              className="px-2 py-1 text-xs font-medium text-white bg-brand-primary hover:bg-brand-primary/90 disabled:opacity-40 rounded"
            >
              {t("save")}
            </button>
          </div>
        </div>
      ) : (
        <div className="px-3 py-2 text-sm text-text-primary whitespace-pre-wrap">
          {comment.text}
        </div>
      )}
    </div>
  );
}

/** ISO 날짜 문자열을 상대 시간 표시로 변환한다 */
function formatTimeAgo(isoDate: string): string {
  const now = Date.now();
  const then = new Date(isoDate).getTime();
  const diffMs = now - then;
  const minutes = Math.floor(diffMs / 60000);

  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
