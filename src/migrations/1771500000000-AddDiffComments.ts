import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * diff_comments 테이블을 생성한다.
 * Diff 뷰에서 파일의 특정 라인에 인라인 코멘트를 저장하기 위한 테이블이다.
 */
export class AddDiffComments1771500000000 implements MigrationInterface {
  name = "AddDiffComments1771500000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "diff_comments" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "task_id" uuid NOT NULL,
        "file_path" varchar(500) NOT NULL,
        "line_number" int NOT NULL,
        "side" varchar(20) NOT NULL DEFAULT 'modified',
        "text" text NOT NULL,
        "code_line" text,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_diff_comments" PRIMARY KEY ("id"),
        CONSTRAINT "FK_diff_comments_task" FOREIGN KEY ("task_id")
          REFERENCES "kanban_tasks"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_diff_comments_task_file"
        ON "diff_comments" ("task_id", "file_path")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_diff_comments_task_file"`);
    await queryRunner.query(`DROP TABLE "diff_comments"`);
  }
}
