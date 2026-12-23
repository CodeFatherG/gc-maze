// The project's own lint rules, for what neither the type check nor Oxlint's built-in rules can see.
import type { RuleTester } from 'oxlint/plugins-dev';

type Rule = Parameters<RuleTester['run']>[1];
type Visitor = ReturnType<NonNullable<Rule['create']>>;
type Property = Parameters<NonNullable<Visitor['Property']>>[0];
type Call = Parameters<NonNullable<Visitor['CallExpression']>>[0];

/** The name a property key or member access gives, or null when it is worked out at run time. */
function nameOf(key: Property['key'] | Call['callee']): string | null {
  if (key.type === 'Identifier') return key.name;
  if (key.type === 'Literal' && typeof key.value === 'string') return key.value;
  return null;
}

const isZero = (value: Property['value']): boolean => value.type === 'Literal' && value.value === 0;

const NEVER_RETRY = 'Never retry a failed browser test: a retry hides a test that fails only sometimes.';

const noRetries: Rule = {
  create: (context) => ({
    Property(node) {
      if (nameOf(node.key) === 'retries' && !isZero(node.value)) context.report({ node, message: NEVER_RETRY });
    },
    AssignmentExpression(node) {
      const { left, right } = node;
      if (left.type !== 'MemberExpression' || nameOf(left.property) !== 'retries') return;
      if (!isZero(right)) context.report({ node, message: NEVER_RETRY });
    },
  }),
};

const RAW_MESSAGING = ['postMessage', 'onmessage'];
const USE_PROTOCOL = 'Send and hear worker messages through the typed functions in src/infrastructure/maker-session/worker/protocol.ts.';

const typedWorkerMessages: Rule = {
  create: (context) => ({
    Identifier(node) {
      if (RAW_MESSAGING.includes(node.name)) context.report({ node, message: USE_PROTOCOL });
    },
    Literal(node) {
      if (RAW_MESSAGING.includes(String(node.value))) context.report({ node, message: USE_PROTOCOL });
    },
    CallExpression(node) {
      const { callee } = node;
      const called = nameOf(callee.type === 'MemberExpression' ? callee.property : callee);
      const [event] = node.arguments;
      if (called === 'addEventListener' && event?.type === 'Literal' && event.value === 'message') {
        context.report({ node, message: USE_PROTOCOL });
      }
    },
  }),
};

export default {
  meta: { name: 'gc-maze' },
  rules: { 'no-retries': noRetries, 'typed-worker-messages': typedWorkerMessages },
};
