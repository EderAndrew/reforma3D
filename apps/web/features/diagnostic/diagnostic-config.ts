/**
 * TEMPORÁRIO — não é contrato de domínio (FR-042, FR-052).
 *
 * Configuração e validação do diagnóstico da fundação técnica. Existe só para comprovar a
 * integração da stack (Zod + Zustand + cena 3D) e NÃO DEVE servir de base para o modelo de projeto
 * residencial, plantas ou geometria. As distâncias da câmera são unidades de cena do three.js, sem
 * significado métrico. Ver specs/001-project-foundation/data-model.md §1–3.
 */
import { z } from "zod";

// Sem isto o Zod testa `Function("")` para decidir se gera código, e a CSP registra a violação (SEC-003).
z.config({ jitless: true });

/** Erro exposto a testes e à UI: `field` = `path.join(".")`, mensagem em pt-BR (SEC-012). */
export interface DiagnosticValidationIssue {
  field: string;
  message: string;
}

export type DiagnosticValidationResult<T> =
  { ok: true; value: T } | { ok: false; issues: DiagnosticValidationIssue[] };

const COLOR_MESSAGE = "Cor inválida: use o formato #RRGGBB.";
const HEX_PATTERN = /^#[0-9a-f]{6}$/;

/** Trim + minúsculas, sem coerção de outros formatos (FR-100). */
export function normalizeHexColor(input: string): string {
  return input.trim().toLowerCase();
}

export const DiagnosticColor = z.preprocess(
  (value) => (typeof value === "string" ? normalizeHexColor(value) : value),
  z
    .string({ error: COLOR_MESSAGE })
    .regex(HEX_PATTERN, { error: COLOR_MESSAGE }),
);

const nonBlank = (message: string) =>
  z.string().refine((value) => value.trim().length > 0, { error: message });

export const DiagnosticPaletteEntry = z.object({
  id: nonBlank("O identificador da cor não pode ser vazio."),
  label: nonBlank("O nome da cor não pode ser vazio."),
  hex: DiagnosticColor,
});

// No Zod 4, `z.number()` já rejeita `NaN` e `±Infinity` (`.finite()` virou no-op obsoleto).

const DiagnosticCamera = z
  .object({
    position: z.tuple([z.number(), z.number(), z.number()]),
    minDistance: z
      .number()
      .gt(0, { error: "A distância mínima deve ser maior que zero." }),
    maxDistance: z.number(),
    maxPolarAngle: z
      .number()
      .gt(0, { error: "O ângulo polar máximo deve ser maior que zero." })
      .lt(Math.PI / 2, {
        error: "O ângulo polar máximo deve ser menor que π/2.",
      }),
  })
  .superRefine((camera, ctx) => {
    if (camera.maxDistance <= camera.minDistance) {
      ctx.addIssue({
        code: "custom",
        path: ["maxDistance"],
        message: "A distância máxima deve ser maior que a distância mínima.",
      });
      return;
    }
    const length = Math.hypot(...camera.position);
    if (length < camera.minDistance || length > camera.maxDistance) {
      ctx.addIssue({
        code: "custom",
        path: ["position"],
        message:
          "A posição inicial da câmera deve ficar entre as distâncias mínima e máxima.",
      });
    }
  });

export const DiagnosticConfig = z
  .object({
    palette: z
      .array(DiagnosticPaletteEntry)
      .min(2, { error: "A paleta deve ter pelo menos 2 cores." })
      .max(8, { error: "A paleta deve ter no máximo 8 cores." })
      .superRefine((palette, ctx) => {
        const seen = new Set<string>();
        palette.forEach((entry, index) => {
          if (seen.has(entry.id)) {
            ctx.addIssue({
              code: "custom",
              path: [index, "id"],
              message: `Identificador de cor repetido: "${entry.id}".`,
            });
          }
          seen.add(entry.id);
        });
      }),
    initialColorId: z.string(),
    initialVisible: z.boolean(),
    camera: DiagnosticCamera,
  })
  .superRefine((config, ctx) => {
    if (!config.palette.some((entry) => entry.id === config.initialColorId)) {
      ctx.addIssue({
        code: "custom",
        path: ["initialColorId"],
        message: "initialColorId: cor inicial não existe na paleta.",
      });
    }
  });

export type DiagnosticColor = z.infer<typeof DiagnosticColor>;
export type DiagnosticPaletteEntry = z.infer<typeof DiagnosticPaletteEntry>;
export type DiagnosticConfig = z.infer<typeof DiagnosticConfig>;

const TYPE_NAMES: Record<string, string> = {
  string: "um texto",
  number: "um número",
  boolean: "verdadeiro ou falso",
  array: "uma lista",
  tuple: "uma lista",
  object: "um objeto",
};

/**
 * Mensagens padrão em pt-BR para os casos sem mensagem própria no schema. Nenhuma menciona a
 * biblioteca, o tipo recebido ou detalhes internos.
 */
const ptBRErrorMap: z.core.$ZodErrorMap = (issue) => {
  switch (issue.code) {
    case "invalid_type":
      if (issue.input === undefined) return "Campo obrigatório ausente.";
      if (issue.expected === "number" && typeof issue.input === "number") {
        return "Deve ser um número finito.";
      }
      return `Tipo inválido: informe ${TYPE_NAMES[issue.expected] ?? "um valor válido"}.`;
    case "too_small":
      return issue.origin === "array"
        ? `Deve ter pelo menos ${String(issue.minimum)} itens.`
        : "Valor abaixo do mínimo.";
    case "too_big":
      return issue.origin === "array"
        ? `Deve ter no máximo ${String(issue.maximum)} itens.`
        : "Valor acima do máximo.";
    case "invalid_value":
      return "Valor não permitido.";
    case "unrecognized_keys":
      return "Campo não reconhecido.";
    default:
      return "Valor inválido.";
  }
};

/** Valida com mensagens pt-BR e converte o erro em `DiagnosticValidationIssue[]`. */
export function validateWith<T extends z.ZodType>(
  schema: T,
  input: unknown,
  basePath: string[] = [],
): DiagnosticValidationResult<z.infer<T>> {
  const result = schema.safeParse(input, { error: ptBRErrorMap });
  if (result.success) return { ok: true, value: result.data };
  return {
    ok: false,
    issues: result.error.issues.map((issue) => ({
      field: [...basePath, ...issue.path.map(String)].join("."),
      message: issue.message,
    })),
  };
}

export function validateDiagnosticColor(input: unknown) {
  return validateWith(DiagnosticColor, input);
}

export function validateDiagnosticConfig(input: unknown) {
  return validateWith(DiagnosticConfig, input);
}

/** Valor padrão, validado com `parse` no carregamento do módulo (data-model.md §3). */
export const DIAGNOSTIC_CONFIG: DiagnosticConfig = DiagnosticConfig.parse({
  palette: [
    { id: "salvia", label: "Sálvia", hex: "#52796f" },
    { id: "madeira", label: "Madeira", hex: "#c6a98b" },
    { id: "grafite", label: "Grafite", hex: "#505a52" },
    { id: "creme", label: "Creme", hex: "#f3f0e8" },
    { id: "verde-suave", label: "Verde suave", hex: "#9db09f" },
  ],
  initialColorId: "salvia",
  initialVisible: true,
  camera: {
    position: [4, 3, 5],
    minDistance: 3,
    maxDistance: 12,
    maxPolarAngle: 1.45,
  },
});

// Violação proposital da T067, revertida no commit seguinte.
export const t067: number = "erro de tipo proposital";
