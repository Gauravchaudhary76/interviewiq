import type { DsaParamType, ProblemTestCase, SeedProblemSpec } from "@/lib/dsa/problems-data";

export type SupportedCodeLanguage = "python" | "javascript" | "java" | "cpp";

export function buildWrappedSource(
  language: SupportedCodeLanguage,
  userCode: string,
  problem: SeedProblemSpec,
  testCases: ProblemTestCase[]
): string {
  const casesJson = JSON.stringify(testCases.map((tc) => tc.args));

  if (language === "python") {
    const needList =
      problem.paramTypes.includes("ListNode") || problem.returnType === "ListNode";
    const needTree =
      problem.paramTypes.includes("TreeNode") || problem.returnType === "TreeNode";

    const helpers = `
import json
from collections import deque

${
  needList
    ? `class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

def __to_list(arr):
    dummy = ListNode(0)
    cur = dummy
    for v in arr:
        cur.next = ListNode(v)
        cur = cur.next
    return dummy.next

def __from_list(node):
    out = []
    seen = set()
    while node and id(node) not in seen:
        seen.add(id(node))
        out.append(node.val)
        node = node.next
    return out
`
    : ""
}
${
  needTree
    ? `class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

def __to_tree(arr):
    if not arr or arr[0] is None:
        return None
    root = TreeNode(arr[0])
    q = deque([root])
    i = 1
    while q and i < len(arr):
        node = q.popleft()
        if i < len(arr) and arr[i] is not None:
            node.left = TreeNode(arr[i])
            q.append(node.left)
        i += 1
        if i < len(arr) and arr[i] is not None:
            node.right = TreeNode(arr[i])
            q.append(node.right)
        i += 1
    return root
`
    : ""
}
`;

    const argPrep = problem.paramTypes
      .map((t, idx) => {
        if (t === "ListNode") return `__to_list(args[${idx}])`;
        if (t === "TreeNode") return `__to_tree(args[${idx}])`;
        return `args[${idx}]`;
      })
      .join(", ");

    const outExpr =
      problem.returnType === "ListNode" ? "__from_list(__res)" : "__res";

    return `${helpers}
${userCode}

if __name__ == "__main__":
    __cases = json.loads(${JSON.stringify(casesJson)})
    __results = []
    for args in __cases:
        __res = ${problem.functionName}(${argPrep})
        __results.append(${outExpr})
    print("__IIQ_RESULTS__:" + json.dumps(__results))
`;
  }

  if (language === "javascript") {
    const needList =
      problem.paramTypes.includes("ListNode") || problem.returnType === "ListNode";
    const needTree =
      problem.paramTypes.includes("TreeNode") || problem.returnType === "TreeNode";

    const helpers = `
${
  needList
    ? `function ListNode(val, next = null) { this.val = val; this.next = next; }
function __toList(arr) {
  const dummy = new ListNode(0);
  let cur = dummy;
  for (const v of arr) { cur.next = new ListNode(v); cur = cur.next; }
  return dummy.next;
}
function __fromList(node) {
  const out = [];
  const seen = new Set();
  while (node && !seen.has(node)) { seen.add(node); out.push(node.val); node = node.next; }
  return out;
}
`
    : ""
}
${
  needTree
    ? `function TreeNode(val, left = null, right = null) { this.val = val; this.left = left; this.right = right; }
function __toTree(arr) {
  if (!arr || arr.length === 0 || arr[0] === null) return null;
  const root = new TreeNode(arr[0]);
  const q = [root];
  let i = 1;
  while (q.length && i < arr.length) {
    const node = q.shift();
    if (i < arr.length && arr[i] !== null) { node.left = new TreeNode(arr[i]); q.push(node.left); }
    i++;
    if (i < arr.length && arr[i] !== null) { node.right = new TreeNode(arr[i]); q.push(node.right); }
    i++;
  }
  return root;
}
`
    : ""
}
`;

    const argPrep = problem.paramTypes
      .map((t, idx) => {
        if (t === "ListNode") return `__toList(args[${idx}])`;
        if (t === "TreeNode") return `__toTree(args[${idx}])`;
        return `args[${idx}]`;
      })
      .join(", ");

    const outExpr =
      problem.returnType === "ListNode" ? "__fromList(__res)" : "__res";

    return `${helpers}
${userCode}

const __cases = ${casesJson};
const __results = [];
for (const args of __cases) {
  const __res = ${problem.functionName}(${argPrep});
  __results.push(${outExpr});
}
console.log("__IIQ_RESULTS__:" + JSON.stringify(__results));
`;
  }

  if (language === "java") {
    return buildJavaHarness(userCode, problem, testCases);
  }

  return buildCppHarness(userCode, problem, testCases);
}

function javaLiteral(val: unknown, type: DsaParamType): string {
  if (type === "int") return String(Number(val));
  if (type === "boolean") return val ? "true" : "false";
  if (type === "string") return JSON.stringify(String(val));
  if (type === "int[]") {
    const arr = (val as number[]).map((n) => Number(n)).join(",");
    return `new int[]{${arr}}`;
  }
  if (type === "string[]") {
    const arr = (val as string[]).map((s) => JSON.stringify(s)).join(",");
    return `new String[]{${arr}}`;
  }
  if (type === "int[][]") {
    const rows = (val as number[][])
      .map((r) => `new int[]{${r.join(",")}}`)
      .join(",");
    return `new int[][]{${rows}}`;
  }
  if (type === "char[][]") {
    const rows = (val as string[][])
      .map((r) => `new char[]{${r.map((c) => `'${c[0] ?? "0"}'`).join(",")}}`)
      .join(",");
    return `new char[][]{${rows}}`;
  }
  if (type === "ListNode") {
    const arr = (val as number[]).join(",");
    return `__toList(new int[]{${arr}})`;
  }
  if (type === "TreeNode") {
    const arr = (val as Array<number | null>)
      .map((v) => (v === null ? "null" : String(v)))
      .join(",");
    return `__toTree(new Integer[]{${arr}})`;
  }
  return "null";
}

function buildJavaHarness(
  userCode: string,
  problem: SeedProblemSpec,
  testCases: ProblemTestCase[]
): string {
  const needList =
    problem.paramTypes.includes("ListNode") || problem.returnType === "ListNode";
  const needTree =
    problem.paramTypes.includes("TreeNode") || problem.returnType === "TreeNode";

  const listNodeDef = needList
    ? `class ListNode { int val; ListNode next; ListNode(int v){val=v;} }`
    : "";
  const treeNodeDef = needTree
    ? `class TreeNode { int val; TreeNode left; TreeNode right; TreeNode(int v){val=v;} }`
    : "";

  const invocations = testCases
    .map((tc, i) => {
      const args = tc.args
        .map((arg, idx) => javaLiteral(arg, problem.paramTypes[idx]))
        .join(", ");
      const call = `sol.${problem.functionName}(${args})`;
      const printer = (() => {
        switch (problem.returnType) {
          case "int":
          case "boolean":
            return `sb.append(${call});`;
          case "string":
            return `sb.append(__jsonStr(${call}));`;
          case "int[]":
            return `sb.append(__jsonIntArr(${call}));`;
          case "string[]":
            return `sb.append(__jsonStrArr(${call}));`;
          case "ListNode":
            return `sb.append(__jsonList(${call}));`;
          default:
            return `sb.append("null");`;
        }
      })();
      return `${i > 0 ? `sb.append(",");` : ""}\n            ${printer}`;
    })
    .join("\n            ");

  return `import java.util.*;

${listNodeDef}
${treeNodeDef}

${userCode}

public class Main {
    static String __jsonStr(String s) {
        if (s == null) return "null";
        return "\\"" + s.replace("\\\\", "\\\\\\\\").replace("\\"", "\\\\\\"") + "\\"";
    }
    static String __jsonIntArr(int[] a) {
        if (a == null) return "[]";
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < a.length; i++) {
            if (i > 0) sb.append(",");
            sb.append(a[i]);
        }
        return sb.append("]").toString();
    }
    static String __jsonStrArr(String[] a) {
        if (a == null) return "[]";
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < a.length; i++) {
            if (i > 0) sb.append(",");
            sb.append(__jsonStr(a[i]));
        }
        return sb.append("]").toString();
    }
    ${
      needList
        ? `static ListNode __toList(int[] a) {
        ListNode d = new ListNode(0), c = d;
        for (int v : a) { c.next = new ListNode(v); c = c.next; }
        return d.next;
    }
    static String __jsonList(ListNode h) {
        StringBuilder sb = new StringBuilder("[");
        boolean first = true;
        int guard = 0;
        while (h != null && guard++ < 10000) {
            if (!first) sb.append(",");
            first = false;
            sb.append(h.val);
            h = h.next;
        }
        return sb.append("]").toString();
    }`
        : ""
    }
    ${
      needTree
        ? `static TreeNode __toTree(Integer[] a) {
        if (a == null || a.length == 0 || a[0] == null) return null;
        TreeNode root = new TreeNode(a[0]);
        Queue<TreeNode> q = new LinkedList<>();
        q.add(root);
        int i = 1;
        while (!q.isEmpty() && i < a.length) {
            TreeNode n = q.poll();
            if (i < a.length && a[i] != null) { n.left = new TreeNode(a[i]); q.add(n.left); }
            i++;
            if (i < a.length && a[i] != null) { n.right = new TreeNode(a[i]); q.add(n.right); }
            i++;
        }
        return root;
    }`
        : ""
    }
    public static void main(String[] args) {
        Solution sol = new Solution();
        StringBuilder sb = new StringBuilder("[");
        ${invocations}
        sb.append("]");
        System.out.println("__IIQ_RESULTS__:" + sb.toString());
    }
}
`;
}

function cppLiteral(val: unknown, type: DsaParamType): string {
  if (type === "int") return String(Number(val));
  if (type === "boolean") return val ? "true" : "false";
  if (type === "string") return JSON.stringify(String(val));
  if (type === "int[]") return `vector<int>{${(val as number[]).join(",")}}`;
  if (type === "string[]")
    return `vector<string>{${(val as string[]).map((s) => JSON.stringify(s)).join(",")}}`;
  if (type === "int[][]")
    return `vector<vector<int>>{${(val as number[][]).map((r) => `{${r.join(",")}}`).join(",")}}`;
  if (type === "char[][]")
    return `vector<vector<char>>{${(val as string[][]).map((r) => `{${r.map((c) => `'${c[0] ?? "0"}'`).join(",")}}`).join(",")}}`;
  if (type === "ListNode") return `__toList({${(val as number[]).join(",")}})`;
  if (type === "TreeNode")
    return `__toTree({${(val as Array<number | null>).map((v) => (v === null ? "INT_MIN" : String(v))).join(",")}})`;
  return "{}";
}

function buildCppHarness(
  userCode: string,
  problem: SeedProblemSpec,
  testCases: ProblemTestCase[]
): string {
  const needList =
    problem.paramTypes.includes("ListNode") || problem.returnType === "ListNode";
  const needTree =
    problem.paramTypes.includes("TreeNode") || problem.returnType === "TreeNode";

  const invocations = testCases
    .map((tc, i) => {
      const argDecls = tc.args
        .map((arg, idx) => `auto arg_${i}_${idx} = ${cppLiteral(arg, problem.paramTypes[idx])};`)
        .join(" ");
      const argNames = tc.args.map((_, idx) => `arg_${i}_${idx}`).join(", ");
      const call = `sol.${problem.functionName}(${argNames})`;
      const printer = (() => {
        switch (problem.returnType) {
          case "int":
            return `cout << (${call});`;
          case "boolean":
            return `cout << ((${call}) ? "true" : "false");`;
          case "string":
            return `cout << __jsonStr(${call});`;
          case "int[]":
            return `cout << __jsonIntArr(${call});`;
          case "string[]":
            return `cout << __jsonStrArr(${call});`;
          case "ListNode":
            return `cout << __jsonList(${call});`;
          default:
            return `cout << "null";`;
        }
      })();
      return `${i > 0 ? `cout << ",";` : ""} { ${argDecls} ${printer} }`;
    })
    .join("\n    ");

  return `#include <iostream>
#include <vector>
#include <string>
#include <queue>
#include <climits>
using namespace std;

${needList ? `struct ListNode { int val; ListNode* next; ListNode(int x): val(x), next(nullptr) {} };` : ""}
${needTree ? `struct TreeNode { int val; TreeNode* left; TreeNode* right; TreeNode(int x): val(x), left(nullptr), right(nullptr) {} };` : ""}

${userCode}

string __jsonStr(const string& s) {
    string out = "\\"";
    for (char c : s) {
        if (c == '\\\\') out += "\\\\\\\\";
        else if (c == '"') out += "\\\\\\"";
        else out += c;
    }
    return out + "\\"";
}
string __jsonIntArr(const vector<int>& a) {
    string s = "[";
    for (size_t i = 0; i < a.size(); i++) {
        if (i > 0) s += ",";
        s += to_string(a[i]);
    }
    return s + "]";
}
string __jsonStrArr(const vector<string>& a) {
    string s = "[";
    for (size_t i = 0; i < a.size(); i++) {
        if (i > 0) s += ",";
        s += __jsonStr(a[i]);
    }
    return s + "]";
}
${
  needList
    ? `ListNode* __toList(const vector<int>& a) {
    ListNode d(0); ListNode* c = &d;
    for (int v : a) { c->next = new ListNode(v); c = c->next; }
    return d.next;
}
string __jsonList(ListNode* h) {
    string s = "["; bool first = true; int g = 0;
    while (h && g++ < 10000) { if (!first) s += ","; first = false; s += to_string(h->val); h = h->next; }
    return s + "]";
}`
    : ""
}
${
  needTree
    ? `TreeNode* __toTree(const vector<int>& a) {
    if (a.empty() || a[0] == INT_MIN) return nullptr;
    TreeNode* r = new TreeNode(a[0]);
    queue<TreeNode*> q; q.push(r); size_t i = 1;
    while (!q.empty() && i < a.size()) {
        TreeNode* n = q.front(); q.pop();
        if (i < a.size() && a[i] != INT_MIN) { n->left = new TreeNode(a[i]); q.push(n->left); }
        i++;
        if (i < a.size() && a[i] != INT_MIN) { n->right = new TreeNode(a[i]); q.push(n->right); }
        i++;
    }
    return r;
}`
    : ""
}
int main() {
    Solution sol;
    cout << "__IIQ_RESULTS__:[";
    ${invocations}
    cout << "]" << endl;
    return 0;
}
`;
}
