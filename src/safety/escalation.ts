const HUMAN_PATTERNS = [/human/i, /real person/i, /真人/, /人工/, /转人工/];
const SENSITIVE_PATTERNS = [/password/i, /secret/i, /token/i, /ssn/i, /身份证/, /密码/, /银行卡/];
const FINANCIAL_PATTERNS = [/contract/i, /commit/i, /promise/i, /payment/i, /invoice/i, /refund/i, /合同/, /承诺/, /付款/, /发票/, /退款/, /钱/];
const ABUSE_PATTERNS = [/scam/i, /fraud/i, /liar/i, /angry/i, /complaint/i, /骗子/, /投诉/, /辱骂/, /争议/, /纠纷/];

export function classifyEscalationReasons(text: string): string[] {
  const reasons: string[] = [];
  if (HUMAN_PATTERNS.some((pattern) => pattern.test(text))) reasons.push("human-request");
  if (SENSITIVE_PATTERNS.some((pattern) => pattern.test(text))) reasons.push("sensitive-information");
  if (FINANCIAL_PATTERNS.some((pattern) => pattern.test(text))) reasons.push("money-contract-commitment");
  if (ABUSE_PATTERNS.some((pattern) => pattern.test(text))) reasons.push("abuse-dispute");
  return [...new Set(reasons)];
}
