CREATE SEQUENCE IF NOT EXISTS operation_reference_seq
START WITH 1
INCREMENT BY 1;

SELECT setval(
    'operation_reference_seq',
    COALESCE(
        (
            SELECT MAX(
                substring(reference FROM '^AML-OP-([0-9]+)$')::bigint
            )
            FROM "Operation"
            WHERE reference ~ '^AML-OP-[0-9]+$'
        ),
        0
    ) + 1,
    false
);

ALTER TABLE "Operation"
ALTER COLUMN "reference"
SET DEFAULT (
    'AML-OP-' || lpad(
        nextval('operation_reference_seq'::regclass)::text,
        6,
        '0'
    )
);