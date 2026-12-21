/**
 * A small arithmetic language for calculator cards. Formulas come from users
 * and from the AI generator, so they are parsed here and never passed to
 * `eval` or `new Function`.
 *
 * Supported: numbers, input ids, + - * / %, ^ (power), parentheses, unary
 * minus, and the functions min, max, round, floor, ceil, abs.
 * `%` is the remainder operator.
 */

export type FormulaNode =
  | { kind: "num"; value: number }
  | { kind: "var"; name: string }
  | { kind: "neg"; arg: FormulaNode }
  | { kind: "bin"; op: "+" | "-" | "*" | "/" | "%" | "^"; left: FormulaNode; right: FormulaNode }
  | { kind: "call"; fn: FormulaFunction; args: FormulaNode[] };

const FUNCTIONS = {
  min: { arity: [1, 8], run: (a: number[]) => Math.min(...a) },
  max: { arity: [1, 8], run: (a: number[]) => Math.max(...a) },
  round: { arity: [1, 1], run: (a: number[]) => Math.round(a[0]) },
  floor: { arity: [1, 1], run: (a: number[]) => Math.floor(a[0]) },
  ceil: { arity: [1, 1], run: (a: number[]) => Math.ceil(a[0]) },
  abs: { arity: [1, 1], run: (a: number[]) => Math.abs(a[0]) },
} as const;

export type FormulaFunction = keyof typeof FUNCTIONS;

export const MAX_FORMULA_LENGTH = 300;
const MAX_DEPTH = 32;

export type ParseResult =
  | { ok: true; ast: FormulaNode; variables: string[] }
  | { ok: false; error: string };

type Token =
  | { t: "num"; v: number; at: number }
  | { t: "id"; v: string; at: number }
  | { t: "op"; v: string; at: number }
  | { t: "end"; at: number };

function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === " " || ch === "\t" || ch === "\n") {
      i++;
      continue;
    }
    const numMatch = /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i.exec(src.slice(i));
    if (numMatch) {
      tokens.push({ t: "num", v: Number(numMatch[0]), at: i });
      i += numMatch[0].length;
      continue;
    }
    const idMatch = /^[a-z_][a-z0-9_]*/i.exec(src.slice(i));
    if (idMatch) {
      tokens.push({ t: "id", v: idMatch[0], at: i });
      i += idMatch[0].length;
      continue;
    }
    if ("+-*/%^(),".includes(ch)) {
      tokens.push({ t: "op", v: ch, at: i });
      i++;
      continue;
    }
    throw new FormulaError(`Unexpected character "${ch}" at position ${i + 1}`);
  }
  tokens.push({ t: "end", at: src.length });
  return tokens;
}

class FormulaError extends Error {}

/** Parse a formula. Never throws. */
export function parseFormula(src: string): ParseResult {
  if (src.length > MAX_FORMULA_LENGTH) {
    return { ok: false, error: `Formula is longer than ${MAX_FORMULA_LENGTH} characters` };
  }
  try {
    const tokens = tokenize(src);
    let pos = 0;
    const variables = new Set<string>();

    const peek = () => tokens[pos];
    const isOp = (v: string) => {
      const tok = tokens[pos];
      return tok.t === "op" && tok.v === v;
    };
    const expectOp = (v: string) => {
      if (!isOp(v)) throw new FormulaError(`Expected "${v}" at position ${peek().at + 1}`);
      pos++;
    };

    // expr   := term (("+" | "-") term)*
    // term   := unary (("*" | "/" | "%") unary)*
    // unary  := "-" unary | "+" unary | power
    // power  := atom ("^" unary)?        (right-associative)
    // atom   := number | id | id "(" args ")" | "(" expr ")"
    const expr = (depth: number): FormulaNode => {
      if (depth > MAX_DEPTH) throw new FormulaError("Formula is nested too deeply");
      let node = term(depth);
      while (isOp("+") || isOp("-")) {
        const op = (tokens[pos++] as { v: "+" | "-" }).v;
        node = { kind: "bin", op, left: node, right: term(depth) };
      }
      return node;
    };
    const term = (depth: number): FormulaNode => {
      let node = unary(depth);
      while (isOp("*") || isOp("/") || isOp("%")) {
        const op = (tokens[pos++] as { v: "*" | "/" | "%" }).v;
        node = { kind: "bin", op, left: node, right: unary(depth) };
      }
      return node;
    };
    const unary = (depth: number): FormulaNode => {
      if (depth > MAX_DEPTH) throw new FormulaError("Formula is nested too deeply");
      if (isOp("-")) {
        pos++;
        return { kind: "neg", arg: unary(depth + 1) };
      }
      if (isOp("+")) {
        pos++;
        return unary(depth + 1);
      }
      return power(depth);
    };
    const power = (depth: number): FormulaNode => {
      const base = atom(depth);
      if (isOp("^")) {
        pos++;
        return { kind: "bin", op: "^", left: base, right: unary(depth + 1) };
      }
      return base;
    };
    const atom = (depth: number): FormulaNode => {
      const tok = peek();
      if (tok.t === "num") {
        pos++;
        return { kind: "num", value: tok.v };
      }
      if (tok.t === "id") {
        pos++;
        if (isOp("(")) {
          pos++;
          const name = tok.v.toLowerCase();
          if (!(name in FUNCTIONS)) throw new FormulaError(`Unknown function "${tok.v}"`);
          const fn = name as FormulaFunction;
          const args: FormulaNode[] = [];
          if (!isOp(")")) {
            args.push(expr(depth + 1));
            while (isOp(",")) {
              pos++;
              args.push(expr(depth + 1));
            }
          }
          expectOp(")");
          const [lo, hi] = FUNCTIONS[fn].arity;
          if (args.length < lo || args.length > hi) {
            throw new FormulaError(`${fn}() takes ${lo === hi ? lo : `${lo} to ${hi}`} argument(s)`);
          }
          return { kind: "call", fn, args };
        }
        variables.add(tok.v);
        return { kind: "var", name: tok.v };
      }
      if (isOp("(")) {
        pos++;
        const inner = expr(depth + 1);
        expectOp(")");
        return inner;
      }
      if (tok.t === "end") throw new FormulaError("Formula ends unexpectedly");
      throw new FormulaError(`Unexpected "${tok.v}" at position ${tok.at + 1}`);
    };

    if (peek().t === "end") return { ok: false, error: "Formula is empty" };
    const ast = expr(0);
    const rest = peek();
    if (rest.t !== "end") {
      throw new FormulaError(`Unexpected "${String(rest.v)}" at position ${rest.at + 1}`);
    }
    return { ok: true, ast, variables: [...variables] };
  } catch (err) {
    if (err instanceof FormulaError) return { ok: false, error: err.message };
    throw err;
  }
}

/**
 * Evaluate a parsed formula. Unknown variables evaluate to NaN; division by
 * zero gives Infinity. Callers show any non-finite result as "—".
 */
export function evaluateFormula(node: FormulaNode, vars: Record<string, number>): number {
  switch (node.kind) {
    case "num":
      return node.value;
    case "var":
      return Object.hasOwn(vars, node.name) ? vars[node.name] : NaN;
    case "neg":
      return -evaluateFormula(node.arg, vars);
    case "call":
      return FUNCTIONS[node.fn].run(node.args.map((a) => evaluateFormula(a, vars)));
    case "bin": {
      const l = evaluateFormula(node.left, vars);
      const r = evaluateFormula(node.right, vars);
      switch (node.op) {
        case "+":
          return l + r;
        case "-":
          return l - r;
        case "*":
          return l * r;
        case "/":
          return l / r;
        case "%":
          return l % r;
        case "^":
          return l ** r;
      }
    }
  }
}
