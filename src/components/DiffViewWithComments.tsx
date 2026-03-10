"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { DiffEditor } from "@monaco-editor/react";
import { useTranslations } from "next-intl";

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Monaco 타입은 런타임에만 사용 가능하므로 any로 참조한다 */
type MonacoInstance = any;
type DiffEditorInstance = any;
type CodeEditorInstance = any;
import DiffCommentWidget from "./DiffCommentWidget";
import DiffCommentDisplay from "./DiffCommentDisplay";
import type { DiffCommentData } from "@/app/actions/diffComments";
import {
  createComment,
  updateComment,
  deleteComment,
  getCommentsForFile,
} from "@/app/actions/diffComments";

interface DiffViewWithCommentsProps {
  originalContent: string;
  modifiedContent: string;
  filePath: string;
  taskId: string;
  language?: string;
}

/** 파일 확장자에서 Monaco 에디터 언어를 추론한다 */
function detectLanguage(filePath: string): string {
  const ext = filePath.split(".").pop()?.toLowerCase();
  const languageMap: Record<string, string> = {
    ts: "typescript", tsx: "typescriptreact", js: "javascript", jsx: "javascriptreact",
    py: "python", rb: "ruby", go: "go", rs: "rust", java: "java", kt: "kotlin",
    swift: "swift", c: "c", cpp: "cpp", h: "c", hpp: "cpp", cs: "csharp", php: "php",
    html: "html", css: "css", scss: "scss", less: "less", json: "json", yaml: "yaml",
    yml: "yaml", xml: "xml", md: "markdown", sql: "sql", sh: "shell", bash: "shell",
    zsh: "shell", dockerfile: "dockerfile", toml: "toml", ini: "ini", nix: "nix",
    env: "plaintext", txt: "plaintext", dart: "dart", vue: "html", svelte: "html",
  };
  return languageMap[ext ?? ""] ?? "plaintext";
}

/**
 * Monaco DiffEditor에 인라인 코멘트 기능을 추가한 래퍼 컴포넌트.
 * modified 측 에디터의 gutter를 클릭하면 해당 라인에 코멘트를 남길 수 있다.
 * 코멘트는 Monaco의 viewZones API를 사용해 에디터 내부에 인라인으로 표시된다.
 */
export default function DiffViewWithComments({
  originalContent,
  modifiedContent,
  filePath,
  taskId,
  language,
}: DiffViewWithCommentsProps) {
  const t = useTranslations("diffView");
  const resolvedLanguage = language ?? detectLanguage(filePath);

  const [comments, setComments] = useState<DiffCommentData[]>([]);
  const [activeCommentLine, setActiveCommentLine] = useState<number | null>(null);
  const editorRef = useRef<DiffEditorInstance | null>(null);
  const monacoRef = useRef<MonacoInstance | null>(null);

  /** 파일이 변경되면 코멘트를 다시 로드한다 */
  useEffect(() => {
    let cancelled = false;
    getCommentsForFile(taskId, filePath).then((data) => {
      if (!cancelled) setComments(data);
    });
    return () => { cancelled = true; };
  }, [taskId, filePath]);

  /** 에디터가 마운트되면 gutter 클릭 이벤트를 설정한다 */
  const handleEditorMount = useCallback(
    (diffEditor: DiffEditorInstance, monaco: MonacoInstance) => {
      editorRef.current = diffEditor;
      monacoRef.current = monaco;

      const modifiedEditor = diffEditor.getModifiedEditor();

      /** modified 측 gutter 영역 클릭 시 코멘트 위젯을 토글한다 */
      modifiedEditor.onMouseDown((e: any) => {
        if (
          e.target.type === monaco.editor.MouseTargetType.GUTTER_LINE_NUMBERS ||
          e.target.type === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN
        ) {
          const lineNumber = e.target.position?.lineNumber;
          if (lineNumber) {
            setActiveCommentLine((prev) =>
              prev === lineNumber ? null : lineNumber,
            );
          }
        }
      });

      /** 코멘트가 있는 라인에 glyph margin 데코레이션을 추가한다 */
      updateDecorations(modifiedEditor, monaco);
    },
    [],
  );

  /** 코멘트 변경 시 glyph 데코레이션을 업데이트한다 */
  const updateDecorations = useCallback(
    (modifiedEditor: CodeEditorInstance, monaco: MonacoInstance) => {
      const commentLines = new Set(comments.map((c) => c.lineNumber));
      const decorations = Array.from(commentLines).map(
        (lineNumber) => ({
          range: new monaco.Range(lineNumber, 1, lineNumber, 1),
          options: {
            glyphMarginClassName: "diff-comment-glyph",
            glyphMarginHoverMessage: { value: t("commentClickHint") },
          },
        }),
      );
      modifiedEditor.createDecorationsCollection(decorations);
    },
    [comments, t],
  );

  /** 코멘트 변경 시 데코레이션을 다시 적용한다 */
  useEffect(() => {
    if (editorRef.current && monacoRef.current) {
      const modifiedEditor = editorRef.current.getModifiedEditor();
      updateDecorations(modifiedEditor, monacoRef.current);
    }
  }, [comments, updateDecorations]);

  /** 새 코멘트를 생성한다 */
  const handleAddComment = useCallback(
    async (text: string) => {
      if (activeCommentLine === null) return;

      /** 해당 라인의 코드 내용을 가져온다 */
      const modifiedEditor = editorRef.current?.getModifiedEditor();
      const codeLine = modifiedEditor?.getModel()?.getLineContent(activeCommentLine) ?? null;

      const newComment = await createComment({
        taskId,
        filePath,
        lineNumber: activeCommentLine,
        side: "modified",
        text,
        codeLine: codeLine ?? undefined,
      });

      setComments((prev) => [...prev, newComment]);
      setActiveCommentLine(null);
    },
    [activeCommentLine, taskId, filePath],
  );

  /** 코멘트를 수정한다 */
  const handleUpdateComment = useCallback(
    async (commentId: string, text: string) => {
      const updated = await updateComment(commentId, text);
      if (updated) {
        setComments((prev) =>
          prev.map((c) => (c.id === commentId ? updated : c)),
        );
      }
    },
    [],
  );

  /** 코멘트를 삭제한다 */
  const handleDeleteComment = useCallback(
    async (commentId: string) => {
      const success = await deleteComment(commentId);
      if (success) {
        setComments((prev) => prev.filter((c) => c.id !== commentId));
      }
    },
    [],
  );

  /** 라인별로 코멘트를 그룹핑한다 */
  const commentsByLine = new Map<number, DiffCommentData[]>();
  for (const c of comments) {
    const arr = commentsByLine.get(c.lineNumber) ?? [];
    arr.push(c);
    commentsByLine.set(c.lineNumber, arr);
  }

  return (
    <div className="flex flex-col h-full">
      {/* 코멘트 요약 바 */}
      {comments.length > 0 && (
        <div className="shrink-0 flex items-center gap-2 px-4 py-1.5 bg-bg-surface border-b border-border-default">
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="currentColor"
            className="text-brand-primary"
          >
            <path d="M1 2.75C1 1.784 1.784 1 2.75 1h10.5c.966 0 1.75.784 1.75 1.75v7.5A1.75 1.75 0 0113.25 12H9.06l-2.573 2.573A1.458 1.458 0 014 13.543V12H2.75A1.75 1.75 0 011 10.25v-7.5z" />
          </svg>
          <span className="text-xs text-text-secondary">
            {t("commentCount", { count: comments.length })}
          </span>
        </div>
      )}

      {/* Monaco Diff Editor */}
      <div className="flex-1 relative">
        <DiffEditor
          original={originalContent}
          modified={modifiedContent}
          language={resolvedLanguage}
          theme="light"
          onMount={handleEditorMount}
          options={{
            readOnly: true,
            renderSideBySide: true,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            fontSize: 13,
            lineNumbers: "on",
            wordWrap: "off",
            renderOverviewRuler: false,
            glyphMargin: true,
          }}
        />
      </div>

      {/* 인라인 코멘트 패널 (에디터 아래에 코멘트 목록 표시) */}
      {(activeCommentLine !== null || comments.length > 0) && (
        <div className="shrink-0 max-h-[40%] overflow-y-auto border-t border-border-default bg-bg-page">
          {/* 새 코멘트 입력 위젯 */}
          {activeCommentLine !== null && (
            <div className="border-b border-border-default">
              <div className="px-3 py-1.5 bg-bg-surface text-xs text-text-muted flex items-center gap-1.5">
                <span>{t("commentOnLine", { line: activeCommentLine })}</span>
                {(() => {
                  const codeLine = editorRef.current
                    ?.getModifiedEditor()
                    ?.getModel()
                    ?.getLineContent(activeCommentLine);
                  return codeLine ? (
                    <code className="text-text-secondary bg-bg-page px-1.5 py-0.5 rounded text-[11px] truncate max-w-[400px]">
                      {codeLine}
                    </code>
                  ) : null;
                })()}
              </div>
              <DiffCommentWidget
                onSubmit={handleAddComment}
                onCancel={() => setActiveCommentLine(null)}
              />
            </div>
          )}

          {/* 기존 코멘트 목록 */}
          {comments.length > 0 && (
            <div className="divide-y divide-border-default">
              {Array.from(commentsByLine.entries())
                .sort(([a], [b]) => a - b)
                .map(([lineNumber, lineComments]) => (
                  <div key={lineNumber}>
                    <div className="px-3 py-1.5 bg-bg-surface text-xs text-text-muted flex items-center gap-1.5">
                      <span className="font-medium text-text-secondary">
                        L{lineNumber}
                      </span>
                      {lineComments[0]?.codeLine && (
                        <code className="text-text-secondary bg-bg-page px-1.5 py-0.5 rounded text-[11px] truncate max-w-[400px]">
                          {lineComments[0].codeLine}
                        </code>
                      )}
                    </div>
                    {lineComments.map((comment) => (
                      <DiffCommentDisplay
                        key={comment.id}
                        comment={comment}
                        onUpdate={handleUpdateComment}
                        onDelete={handleDeleteComment}
                      />
                    ))}
                  </div>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
