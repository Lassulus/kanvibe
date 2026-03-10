import "reflect-metadata";
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from "typeorm";
import { KanbanTask } from "./KanbanTask";

/**
 * Diff 뷰에서 특정 파일의 특정 라인에 남긴 인라인 코멘트를 나타내는 엔티티.
 * 코멘트는 태스크, 파일 경로, 라인 번호, diff 측면(original/modified)으로 식별된다.
 */
@Entity("diff_comments")
export class DiffComment {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @ManyToOne(() => KanbanTask, { onDelete: "CASCADE" })
  @JoinColumn({ name: "task_id" })
  task!: KanbanTask;

  @Column({ name: "task_id", type: "uuid" })
  taskId!: string;

  @Column({ name: "file_path", type: "varchar", length: 500 })
  filePath!: string;

  @Column({ name: "line_number", type: "int" })
  lineNumber!: number;

  /** "original" (left/deleted side) 또는 "modified" (right/added side) */
  @Column({ name: "side", type: "varchar", length: 20, default: "modified" })
  side!: string;

  @Column({ type: "text" })
  text!: string;

  /** 코멘트가 달린 코드 라인의 내용 (컨텍스트 보존용) */
  @Column({ name: "code_line", type: "text", nullable: true })
  codeLine!: string | null;

  @CreateDateColumn({ name: "created_at" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt!: Date;
}
