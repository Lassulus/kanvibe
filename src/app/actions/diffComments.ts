"use server";

import { getDiffCommentRepository, getTaskRepository } from "@/lib/database";
import type { DiffComment } from "@/entities/DiffComment";

export interface DiffCommentData {
  id: string;
  taskId: string;
  filePath: string;
  lineNumber: number;
  side: string;
  text: string;
  codeLine: string | null;
  createdAt: string;
  updatedAt: string;
}

/** 엔티티를 직렬화 가능한 plain object로 변환한다 */
function toData(comment: DiffComment): DiffCommentData {
  return {
    id: comment.id,
    taskId: comment.taskId,
    filePath: comment.filePath,
    lineNumber: comment.lineNumber,
    side: comment.side,
    text: comment.text,
    codeLine: comment.codeLine,
    createdAt: comment.createdAt.toISOString(),
    updatedAt: comment.updatedAt.toISOString(),
  };
}

/** 특정 태스크의 모든 diff 코멘트를 조회한다 */
export async function getCommentsForTask(taskId: string): Promise<DiffCommentData[]> {
  const repo = await getDiffCommentRepository();
  const comments = await repo.find({
    where: { taskId },
    order: { filePath: "ASC", lineNumber: "ASC", createdAt: "ASC" },
  });
  return comments.map(toData);
}

/** 특정 태스크의 특정 파일에 대한 코멘트를 조회한다 */
export async function getCommentsForFile(
  taskId: string,
  filePath: string,
): Promise<DiffCommentData[]> {
  const repo = await getDiffCommentRepository();
  const comments = await repo.find({
    where: { taskId, filePath },
    order: { lineNumber: "ASC", createdAt: "ASC" },
  });
  return comments.map(toData);
}

/** 새 인라인 코멘트를 생성한다 */
export async function createComment(params: {
  taskId: string;
  filePath: string;
  lineNumber: number;
  side: string;
  text: string;
  codeLine?: string;
}): Promise<DiffCommentData> {
  const repo = await getDiffCommentRepository();
  const comment = repo.create({
    taskId: params.taskId,
    filePath: params.filePath,
    lineNumber: params.lineNumber,
    side: params.side,
    text: params.text,
    codeLine: params.codeLine ?? null,
  });
  const saved = await repo.save(comment);
  return toData(saved);
}

/** 코멘트 텍스트를 수정한다 */
export async function updateComment(
  commentId: string,
  text: string,
): Promise<DiffCommentData | null> {
  const repo = await getDiffCommentRepository();
  const comment = await repo.findOne({ where: { id: commentId } });
  if (!comment) return null;

  comment.text = text;
  const saved = await repo.save(comment);
  return toData(saved);
}

/** 코멘트를 삭제한다 */
export async function deleteComment(commentId: string): Promise<boolean> {
  const repo = await getDiffCommentRepository();
  const result = await repo.delete(commentId);
  return (result.affected ?? 0) > 0;
}

/**
 * 태스크의 모든 코멘트를 에이전트에게 보낼 수 있는 마크다운 형식으로 생성한다.
 * 파일별로 그룹핑되어 코드 라인 컨텍스트와 함께 표시된다.
 */
export async function exportCommentsAsMarkdown(taskId: string): Promise<string> {
  const taskRepo = await getTaskRepository();
  const task = await taskRepo.findOne({ where: { id: taskId } });
  const comments = await getCommentsForTask(taskId);

  if (comments.length === 0) return "";

  const branchInfo = task?.branchName ? ` (branch: ${task.branchName})` : "";
  const lines: string[] = [`## Review Comments${branchInfo}`, ""];

  /** 파일별로 코멘트를 그룹핑한다 */
  const byFile = new Map<string, DiffCommentData[]>();
  for (const c of comments) {
    const arr = byFile.get(c.filePath) ?? [];
    arr.push(c);
    byFile.set(c.filePath, arr);
  }

  for (const [filePath, fileComments] of byFile) {
    lines.push(`### ${filePath}`, "");
    for (const c of fileComments) {
      const sideLabel = c.side === "original" ? "(old)" : "(new)";
      lines.push(`**Line ${c.lineNumber}** ${sideLabel}:`);
      if (c.codeLine) {
        lines.push("```", c.codeLine, "```");
      }
      lines.push(`> ${c.text}`, "");
    }
  }

  return lines.join("\n");
}
