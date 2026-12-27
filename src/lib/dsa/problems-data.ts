export type DsaParamType =
  | "int"
  | "boolean"
  | "string"
  | "int[]"
  | "string[]"
  | "int[][]"
  | "char[][]"
  | "ListNode"
  | "TreeNode";

export interface ProblemExample {
  input: string;
  output: string;
  explanation?: string;
}

export interface ProblemTestCase {
  args: unknown[];
  expected: unknown;
  isHidden: boolean;
  displayInput: string;
  displayExpected: string;
}

export interface SeedProblemSpec {
  slug: string;
  title: string;
  topic: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  description: string;
  constraints: string[];
  examples: ProblemExample[];
  hints: string[];
  functionName: string;
  paramNames: string[];
  paramTypes: DsaParamType[];
  returnType: DsaParamType;
  unorderedOutput?: boolean;
  expectedTime: string;
  expectedSpace: string;
  optimalApproach: string;
  starterCode: {
    python: string;
    javascript: string;
    java: string;
    cpp: string;
  };
  testCases: ProblemTestCase[];
}

export const DSA_TOPICS = [
  "Arrays",
  "Strings",
  "Hashing",
  "Two Pointers",
  "Sliding Window",
  "Binary Search",
  "Recursion",
  "Backtracking",
  "Linked Lists",
  "Stacks",
  "Queues",
  "Trees",
  "Binary Search Trees",
  "Heaps",
  "Graphs",
  "Greedy Algorithms",
  "Dynamic Programming",
  "Bit Manipulation",
] as const;

export const SEED_PROBLEMS: SeedProblemSpec[] = [
  {
    slug: "two-sum",
    title: "Two Sum",
    topic: "Arrays",
    difficulty: "EASY",
    description:
      "Given an array of integers `nums` and an integer `target`, return indices of the two numbers such that they add up to `target`.\n\nYou may assume that each input would have exactly one solution, and you may not use the same element twice. You can return the answer in any order.",
    constraints: [
      "2 <= nums.length <= 10^4",
      "-10^9 <= nums[i] <= 10^9",
      "-10^9 <= target <= 10^9",
      "Only one valid answer exists.",
    ],
    examples: [
      {
        input: "nums = [2, 7, 11, 15], target = 9",
        output: "[0, 1]",
        explanation: "Because nums[0] + nums[1] == 9, we return [0, 1].",
      },
      {
        input: "nums = [3, 2, 4], target = 6",
        output: "[1, 2]",
      },
    ],
    hints: [
      "A brute-force approach checks every pair (i, j) in O(n^2) time.",
      "For each element x, you are looking for `target - x`. How can you check if `target - x` was seen earlier in O(1) time?",
      "Use a HashMap storing `{ value: index }` as you iterate through `nums`.",
    ],
    functionName: "twoSum",
    paramNames: ["nums", "target"],
    paramTypes: ["int[]", "int"],
    returnType: "int[]",
    unorderedOutput: true,
    expectedTime: "O(n)",
    expectedSpace: "O(n)",
    optimalApproach:
      "Single-pass HashMap storing each seen value's index; for each x, check whether `target - x` is already in the map.",
    starterCode: {
      python: `def twoSum(nums: list[int], target: int) -> list[int]:\n    # Write your solution here\n    pass\n`,
      javascript: `function twoSum(nums, target) {\n  // Write your solution here\n  return [];\n}\n`,
      java: `import java.util.*;\n\nclass Solution {\n    public int[] twoSum(int[] nums, int target) {\n        // Write your solution here\n        return new int[]{};\n    }\n}\n`,
      cpp: `#include <vector>\n#include <unordered_map>\nusing namespace std;\n\nclass Solution {\npublic:\n    vector<int> twoSum(vector<int>& nums, int target) {\n        // Write your solution here\n        return {};\n    }\n};\n`,
    },
    testCases: [
      {
        args: [[2, 7, 11, 15], 9],
        expected: [0, 1],
        isHidden: false,
        displayInput: "nums = [2,7,11,15], target = 9",
        displayExpected: "[0,1]",
      },
      {
        args: [[3, 2, 4], 6],
        expected: [1, 2],
        isHidden: false,
        displayInput: "nums = [3,2,4], target = 6",
        displayExpected: "[1,2]",
      },
      {
        args: [[3, 3], 6],
        expected: [0, 1],
        isHidden: true,
        displayInput: "nums = [3,3], target = 6",
        displayExpected: "[0,1]",
      },
      {
        args: [[-1, -2, -3, -4, -5], -8],
        expected: [2, 4],
        isHidden: true,
        displayInput: "nums = [-1,-2,-3,-4,-5], target = -8",
        displayExpected: "[2,4]",
      },
    ],
  },
  {
    slug: "maximum-subarray",
    title: "Maximum Subarray",
    topic: "Arrays",
    difficulty: "MEDIUM",
    description:
      "Given an integer array `nums`, find the contiguous subarray (containing at least one number) which has the largest sum and return its sum.",
    constraints: ["1 <= nums.length <= 10^5", "-10^4 <= nums[i] <= 10^4"],
    examples: [
      {
        input: "nums = [-2,1,-3,4,-1,2,1,-5,4]",
        output: "6",
        explanation: "The subarray [4,-1,2,1] has the largest sum 6.",
      },
      { input: "nums = [5,4,-1,7,8]", output: "23" },
    ],
    hints: [
      "Think about whether a running sum should be extended or restarted at index i.",
      "If the current prefix sum becomes negative, carrying it forward hurts future subarrays.",
      "Kadane's algorithm tracks `curr = max(x, curr + x)` and `best = max(best, curr)`.",
    ],
    functionName: "maxSubArray",
    paramNames: ["nums"],
    paramTypes: ["int[]"],
    returnType: "int",
    expectedTime: "O(n)",
    expectedSpace: "O(1)",
    optimalApproach:
      "Kadane's algorithm maintains the maximum subarray sum ending at the current index in O(n) time and O(1) space.",
    starterCode: {
      python: `def maxSubArray(nums: list[int]) -> int:\n    pass\n`,
      javascript: `function maxSubArray(nums) {\n  return 0;\n}\n`,
      java: `class Solution {\n    public int maxSubArray(int[] nums) {\n        return 0;\n    }\n}\n`,
      cpp: `#include <vector>\n#include <algorithm>\nusing namespace std;\n\nclass Solution {\npublic:\n    int maxSubArray(vector<int>& nums) {\n        return 0;\n    }\n};\n`,
    },
    testCases: [
      {
        args: [[-2, 1, -3, 4, -1, 2, 1, -5, 4]],
        expected: 6,
        isHidden: false,
        displayInput: "nums = [-2,1,-3,4,-1,2,1,-5,4]",
        displayExpected: "6",
      },
      {
        args: [[1]],
        expected: 1,
        isHidden: false,
        displayInput: "nums = [1]",
        displayExpected: "1",
      },
      {
        args: [[5, 4, -1, 7, 8]],
        expected: 23,
        isHidden: true,
        displayInput: "nums = [5,4,-1,7,8]",
        displayExpected: "23",
      },
      {
        args: [[-5, -2, -9]],
        expected: -2,
        isHidden: true,
        displayInput: "nums = [-5,-2,-9]",
        displayExpected: "-2",
      },
    ],
  },
  {
    slug: "valid-anagram",
    title: "Valid Anagram",
    topic: "Strings",
    difficulty: "EASY",
    description:
      "Given two strings `s` and `t`, return `true` if `t` is an anagram of `s`, and `false` otherwise.",
    constraints: [
      "1 <= s.length, t.length <= 5 * 10^4",
      "`s` and `t` consist of lowercase English letters.",
    ],
    examples: [
      { input: 's = "anagram", t = "nagaram"', output: "true" },
      { input: 's = "rat", t = "car"', output: "false" },
    ],
    hints: [
      "Two strings of different lengths cannot be anagrams.",
      "Sorting takes O(n log n); can you do it in O(n) using character frequency counting?",
    ],
    functionName: "isAnagram",
    paramNames: ["s", "t"],
    paramTypes: ["string", "string"],
    returnType: "boolean",
    expectedTime: "O(n)",
    expectedSpace: "O(1)",
    optimalApproach:
      "Count character frequencies with a fixed 26-slot array: increment for s, decrement for t, and verify all zeros.",
    starterCode: {
      python: `def isAnagram(s: str, t: str) -> bool:\n    pass\n`,
      javascript: `function isAnagram(s, t) {\n  return false;\n}\n`,
      java: `class Solution {\n    public boolean isAnagram(String s, String t) {\n        return false;\n    }\n}\n`,
      cpp: `#include <string>\nusing namespace std;\n\nclass Solution {\npublic:\n    bool isAnagram(string s, string t) {\n        return false;\n    }\n};\n`,
    },
    testCases: [
      {
        args: ["anagram", "nagaram"],
        expected: true,
        isHidden: false,
        displayInput: 's = "anagram", t = "nagaram"',
        displayExpected: "true",
      },
      {
        args: ["rat", "car"],
        expected: false,
        isHidden: false,
        displayInput: 's = "rat", t = "car"',
        displayExpected: "false",
      },
      {
        args: ["a", "ab"],
        expected: false,
        isHidden: true,
        displayInput: 's = "a", t = "ab"',
        displayExpected: "false",
      },
    ],
  },
  {
    slug: "group-anagrams",
    title: "Group Anagrams",
    topic: "Hashing",
    difficulty: "MEDIUM",
    description:
      "Given an array of strings `strs`, group the anagrams together. Wait — for deterministic checking, return the **number of anagram groups** formed by `strs` (or implement grouping and return `groups.length`). Wait: let's return the count of distinct anagram groups as an integer.",
    constraints: ["1 <= strs.length <= 10^4", "0 <= strs[i].length <= 100"],
    examples: [
      {
        input: 'strs = ["eat","tea","tan","ate","nat","bat"]',
        output: "3",
        explanation: 'Groups: ["bat"], ["nat","tan"], ["ate","eat","tea"].',
      },
      { input: 'strs = [""]', output: "1" },
    ],
    hints: [
      "What canonical key uniquely identifies every anagram group?",
      "Either sort each string or build a 26-character frequency signature as a HashSet/HashMap key.",
    ],
    functionName: "countAnagramGroups",
    paramNames: ["strs"],
    paramTypes: ["string[]"],
    returnType: "int",
    expectedTime: "O(n * k log k)",
    expectedSpace: "O(n * k)",
    optimalApproach:
      "Map each string to its sorted canonical representation or 26-letter count signature inside a HashSet/HashMap and return the number of unique keys.",
    starterCode: {
      python: `def countAnagramGroups(strs: list[str]) -> int:\n    pass\n`,
      javascript: `function countAnagramGroups(strs) {\n  return 0;\n}\n`,
      java: `import java.util.*;\n\nclass Solution {\n    public int countAnagramGroups(String[] strs) {\n        return 0;\n    }\n}\n`,
      cpp: `#include <vector>\n#include <string>\nusing namespace std;\n\nclass Solution {\npublic:\n    int countAnagramGroups(vector<string>& strs) {\n        return 0;\n    }\n};\n`,
    },
    testCases: [
      {
        args: [["eat", "tea", "tan", "ate", "nat", "bat"]],
        expected: 3,
        isHidden: false,
        displayInput: 'strs = ["eat","tea","tan","ate","nat","bat"]',
        displayExpected: "3",
      },
      {
        args: [[""]],
        expected: 1,
        isHidden: false,
        displayInput: 'strs = [""]',
        displayExpected: "1",
      },
      {
        args: [["listen", "silent", "enlist", "hello", "world"]],
        expected: 3,
        isHidden: true,
        displayInput: 'strs = ["listen","silent","enlist","hello","world"]',
        displayExpected: "3",
      },
    ],
  },
  {
    slug: "container-with-most-water",
    title: "Container With Most Water",
    topic: "Two Pointers",
    difficulty: "MEDIUM",
    description:
      "You are given an integer array `height` of length `n`. Find two lines that together with the x-axis form a container, such that the container contains the most water. Return the maximum amount of water a container can store.",
    constraints: ["2 <= height.length <= 10^5", "0 <= height[i] <= 10^4"],
    examples: [
      {
        input: "height = [1,8,6,2,5,4,8,3,7]",
        output: "49",
        explanation: "Max area is between index 1 (height 8) and index 8 (height 7): min(8,7) * (8-1) = 49.",
      },
    ],
    hints: [
      "Start two pointers at the widest possible container: `left = 0`, `right = n - 1`.",
      "The area is limited by the shorter line. Moving the taller pointer inward can never increase the minimum height while width shrinks.",
      "Always move the pointer pointing to the shorter vertical line.",
    ],
    functionName: "maxArea",
    paramNames: ["height"],
    paramTypes: ["int[]"],
    returnType: "int",
    expectedTime: "O(n)",
    expectedSpace: "O(1)",
    optimalApproach:
      "Two pointers starting at both ends; compute area and advance whichever pointer has the smaller height.",
    starterCode: {
      python: `def maxArea(height: list[int]) -> int:\n    pass\n`,
      javascript: `function maxArea(height) {\n  return 0;\n}\n`,
      java: `class Solution {\n    public int maxArea(int[] height) {\n        return 0;\n    }\n}\n`,
      cpp: `#include <vector>\nusing namespace std;\n\nclass Solution {\npublic:\n    int maxArea(vector<int>& height) {\n        return 0;\n    }\n};\n`,
    },
    testCases: [
      {
        args: [[1, 8, 6, 2, 5, 4, 8, 3, 7]],
        expected: 49,
        isHidden: false,
        displayInput: "height = [1,8,6,2,5,4,8,3,7]",
        displayExpected: "49",
      },
      {
        args: [[1, 1]],
        expected: 1,
        isHidden: false,
        displayInput: "height = [1,1]",
        displayExpected: "1",
      },
      {
        args: [[4, 3, 2, 1, 4]],
        expected: 16,
        isHidden: true,
        displayInput: "height = [4,3,2,1,4]",
        displayExpected: "16",
      },
    ],
  },
  {
    slug: "longest-substring-without-repeating-characters",
    title: "Longest Substring Without Repeating Characters",
    topic: "Sliding Window",
    difficulty: "MEDIUM",
    description:
      "Given a string `s`, find the length of the longest substring without repeating characters.",
    constraints: ["0 <= s.length <= 5 * 10^4", "`s` consists of English letters, digits, symbols and spaces."],
    examples: [
      { input: 's = "abcabcbb"', output: "3", explanation: 'The answer is "abc", with length 3.' },
      { input: 's = "bbbbb"', output: "1" },
    ],
    hints: [
      "Maintain a sliding window `[left, right]` with no duplicate characters.",
      "Store the last seen index of each character in a map so `left` can jump past duplicates in O(1).",
    ],
    functionName: "lengthOfLongestSubstring",
    paramNames: ["s"],
    paramTypes: ["string"],
    returnType: "int",
    expectedTime: "O(n)",
    expectedSpace: "O(min(n, charset))",
    optimalApproach:
      "Sliding window with a last-seen index map; advance `left = max(left, lastSeen[c] + 1)` whenever a repeat enters the window.",
    starterCode: {
      python: `def lengthOfLongestSubstring(s: str) -> int:\n    pass\n`,
      javascript: `function lengthOfLongestSubstring(s) {\n  return 0;\n}\n`,
      java: `import java.util.*;\n\nclass Solution {\n    public int lengthOfLongestSubstring(String s) {\n        return 0;\n    }\n}\n`,
      cpp: `#include <string>\n#include <unordered_map>\nusing namespace std;\n\nclass Solution {\npublic:\n    int lengthOfLongestSubstring(string s) {\n        return 0;\n    }\n};\n`,
    },
    testCases: [
      {
        args: ["abcabcbb"],
        expected: 3,
        isHidden: false,
        displayInput: 's = "abcabcbb"',
        displayExpected: "3",
      },
      {
        args: ["bbbbb"],
        expected: 1,
        isHidden: false,
        displayInput: 's = "bbbbb"',
        displayExpected: "1",
      },
      {
        args: ["pwwkew"],
        expected: 3,
        isHidden: true,
        displayInput: 's = "pwwkew"',
        displayExpected: "3",
      },
      {
        args: [""],
        expected: 0,
        isHidden: true,
        displayInput: 's = ""',
        displayExpected: "0",
      },
    ],
  },
  {
    slug: "search-in-rotated-sorted-array",
    title: "Search in Rotated Sorted Array",
    topic: "Binary Search",
    difficulty: "MEDIUM",
    description:
      "Given a strictly increasing integer array `nums` possibly rotated at an unknown pivot index, and an integer `target`, return the index of `target` if it is in `nums`, or `-1` if it is not in `nums`. You must write an algorithm with O(log n) runtime complexity.",
    constraints: ["1 <= nums.length <= 5000", "All values of `nums` are unique."],
    examples: [
      { input: "nums = [4,5,6,7,0,1,2], target = 0", output: "4" },
      { input: "nums = [4,5,6,7,0,1,2], target = 3", output: "-1" },
    ],
    hints: [
      "At least one half (`[left..mid]` or `[mid..right]`) is always cleanly sorted.",
      "Determine which half is sorted, then check if `target` lies inside that sorted range.",
    ],
    functionName: "searchRotated",
    paramNames: ["nums", "target"],
    paramTypes: ["int[]", "int"],
    returnType: "int",
    expectedTime: "O(log n)",
    expectedSpace: "O(1)",
    optimalApproach:
      "Modified binary search: inspect whether left or right half is sorted and discard the half that cannot contain target.",
    starterCode: {
      python: `def searchRotated(nums: list[int], target: int) -> int:\n    pass\n`,
      javascript: `function searchRotated(nums, target) {\n  return -1;\n}\n`,
      java: `class Solution {\n    public int searchRotated(int[] nums, int target) {\n        return -1;\n    }\n}\n`,
      cpp: `#include <vector>\nusing namespace std;\n\nclass Solution {\npublic:\n    int searchRotated(vector<int>& nums, int target) {\n        return -1;\n    }\n};\n`,
    },
    testCases: [
      {
        args: [[4, 5, 6, 7, 0, 1, 2], 0],
        expected: 4,
        isHidden: false,
        displayInput: "nums = [4,5,6,7,0,1,2], target = 0",
        displayExpected: "4",
      },
      {
        args: [[4, 5, 6, 7, 0, 1, 2], 3],
        expected: -1,
        isHidden: false,
        displayInput: "nums = [4,5,6,7,0,1,2], target = 3",
        displayExpected: "-1",
      },
      {
        args: [[1], 1],
        expected: 0,
        isHidden: true,
        displayInput: "nums = [1], target = 1",
        displayExpected: "0",
      },
    ],
  },
  {
    slug: "generate-parentheses",
    title: "Generate Parentheses",
    topic: "Recursion",
    difficulty: "MEDIUM",
    description:
      "Given `n` pairs of parentheses, write a function to generate all combinations of well-formed parentheses, sorted lexicographically.",
    constraints: ["1 <= n <= 8"],
    examples: [
      {
        input: "n = 3",
        output: '["((()))","(()())","(())()","()(())","()()()"]',
      },
      { input: "n = 1", output: '["()"]' },
    ],
    hints: [
      "Track `openCount` and `closeCount` used so far.",
      "You can place `(` if `openCount < n`, and `)` only if `closeCount < openCount`.",
    ],
    functionName: "generateParenthesis",
    paramNames: ["n"],
    paramTypes: ["int"],
    returnType: "string[]",
    unorderedOutput: true,
    expectedTime: "O(4^n / sqrt(n))",
    expectedSpace: "O(n)",
    optimalApproach:
      "Recursive backtracking maintaining open and close counts to prune invalid prefixes immediately.",
    starterCode: {
      python: `def generateParenthesis(n: int) -> list[str]:\n    pass\n`,
      javascript: `function generateParenthesis(n) {\n  return [];\n}\n`,
      java: `import java.util.*;\n\nclass Solution {\n    public String[] generateParenthesis(int n) {\n        return new String[]{};\n    }\n}\n`,
      cpp: `#include <vector>\n#include <string>\nusing namespace std;\n\nclass Solution {\npublic:\n    vector<string> generateParenthesis(int n) {\n        return {};\n    }\n};\n`,
    },
    testCases: [
      {
        args: [1],
        expected: ["()"],
        isHidden: false,
        displayInput: "n = 1",
        displayExpected: '["()"]',
      },
      {
        args: [3],
        expected: ["((()))", "(()())", "(())()", "()(())", "()()()"],
        isHidden: false,
        displayInput: "n = 3",
        displayExpected: '["((()))","(()())","(())()","()(())","()()()"]',
      },
      {
        args: [2],
        expected: ["(())", "()()"],
        isHidden: true,
        displayInput: "n = 2",
        displayExpected: '["(())","()()"]',
      },
    ],
  },
  {
    slug: "n-queens-count",
    title: "N-Queens Configurations",
    topic: "Backtracking",
    difficulty: "HARD",
    description:
      "The n-queens puzzle is the problem of placing `n` queens on an `n x n` chessboard such that no two queens attack each other. Given an integer `n`, return the number of distinct solutions to the n-queens puzzle.",
    constraints: ["1 <= n <= 9"],
    examples: [
      { input: "n = 4", output: "2" },
      { input: "n = 1", output: "1" },
    ],
    hints: [
      "Place one queen per row, trying columns `0..n-1`.",
      "Track occupied columns, main diagonals (`row - col`), and anti-diagonals (`row + col`) in O(1) sets.",
    ],
    functionName: "totalNQueens",
    paramNames: ["n"],
    paramTypes: ["int"],
    returnType: "int",
    expectedTime: "O(n!)",
    expectedSpace: "O(n)",
    optimalApproach:
      "Row-by-row backtracking using column, diagonal (`r - c`), and anti-diagonal (`r + c`) bitmasks or sets.",
    starterCode: {
      python: `def totalNQueens(n: int) -> int:\n    pass\n`,
      javascript: `function totalNQueens(n) {\n  return 0;\n}\n`,
      java: `class Solution {\n    public int totalNQueens(int n) {\n        return 0;\n    }\n}\n`,
      cpp: `class Solution {\npublic:\n    int totalNQueens(int n) {\n        return 0;\n    }\n};\n`,
    },
    testCases: [
      { args: [4], expected: 2, isHidden: false, displayInput: "n = 4", displayExpected: "2" },
      { args: [1], expected: 1, isHidden: false, displayInput: "n = 1", displayExpected: "1" },
      { args: [8], expected: 92, isHidden: true, displayInput: "n = 8", displayExpected: "92" },
    ],
  },
  {
    slug: "reverse-linked-list",
    title: "Reverse Linked List",
    topic: "Linked Lists",
    difficulty: "EASY",
    description:
      "Given the `head` of a singly linked list (represented via `ListNode` with `val` and `next`), reverse the list, and return the reversed list.",
    constraints: ["The number of nodes in the list is in range [0, 5000].", "-5000 <= Node.val <= 5000"],
    examples: [
      { input: "head = [1,2,3,4,5]", output: "[5,4,3,2,1]" },
      { input: "head = []", output: "[]" },
    ],
    hints: [
      "Keep three pointers: `prev = null`, `curr = head`, and `nextTemp`.",
      "Re-point `curr.next = prev` before advancing `prev` and `curr`.",
    ],
    functionName: "reverseList",
    paramNames: ["head"],
    paramTypes: ["ListNode"],
    returnType: "ListNode",
    expectedTime: "O(n)",
    expectedSpace: "O(1)",
    optimalApproach:
      "Iterative pointer reversal with prev/curr/next references in O(n) time and O(1) space.",
    starterCode: {
      python: `# class ListNode:\n#     def __init__(self, val=0, next=None):\n#         self.val = val\n#         self.next = next\n\ndef reverseList(head):\n    pass\n`,
      javascript: `// function ListNode(val, next = null) { this.val = val; this.next = next; }\n\nfunction reverseList(head) {\n  return null;\n}\n`,
      java: `/*\nclass ListNode {\n    int val;\n    ListNode next;\n    ListNode(int val) { this.val = val; }\n}\n*/\n\nclass Solution {\n    public ListNode reverseList(ListNode head) {\n        return null;\n    }\n}\n`,
      cpp: `/*\nstruct ListNode {\n    int val;\n    ListNode *next;\n    ListNode(int x) : val(x), next(nullptr) {}\n};\n*/\n\nclass Solution {\npublic:\n    ListNode* reverseList(ListNode* head) {\n        return nullptr;\n    }\n};\n`,
    },
    testCases: [
      {
        args: [[1, 2, 3, 4, 5]],
        expected: [5, 4, 3, 2, 1],
        isHidden: false,
        displayInput: "head = [1,2,3,4,5]",
        displayExpected: "[5,4,3,2,1]",
      },
      {
        args: [[]],
        expected: [],
        isHidden: false,
        displayInput: "head = []",
        displayExpected: "[]",
      },
      {
        args: [[10, 20]],
        expected: [20, 10],
        isHidden: true,
        displayInput: "head = [10,20]",
        displayExpected: "[20,10]",
      },
    ],
  },
  {
    slug: "valid-parentheses",
    title: "Valid Parentheses",
    topic: "Stacks",
    difficulty: "EASY",
    description:
      "Given a string `s` containing just the characters `'('`, `')'`, `'{'`, `'}'`, `'['` and `']'`, determine if the input string is valid. An input string is valid if open brackets are closed by the same type of brackets in the correct order.",
    constraints: ["1 <= s.length <= 10^4"],
    examples: [
      { input: 's = "()[]{}"', output: "true" },
      { input: 's = "(]"', output: "false" },
    ],
    hints: [
      "Push opening brackets onto a stack.",
      "On a closing bracket, check that the stack is non-empty and its top matches.",
    ],
    functionName: "isValidParentheses",
    paramNames: ["s"],
    paramTypes: ["string"],
    returnType: "boolean",
    expectedTime: "O(n)",
    expectedSpace: "O(n)",
    optimalApproach:
      "Stack matching each closing bracket against the most recently pushed opening bracket.",
    starterCode: {
      python: `def isValidParentheses(s: str) -> bool:\n    pass\n`,
      javascript: `function isValidParentheses(s) {\n  return false;\n}\n`,
      java: `import java.util.*;\n\nclass Solution {\n    public boolean isValidParentheses(String s) {\n        return false;\n    }\n}\n`,
      cpp: `#include <string>\n#include <stack>\nusing namespace std;\n\nclass Solution {\npublic:\n    bool isValidParentheses(string s) {\n        return false;\n    }\n};\n`,
    },
    testCases: [
      { args: ["()[]{}"], expected: true, isHidden: false, displayInput: 's = "()[]{}"', displayExpected: "true" },
      { args: ["(]"], expected: false, isHidden: false, displayInput: 's = "(]"', displayExpected: "false" },
      { args: ["([{}])"], expected: true, isHidden: true, displayInput: 's = "([{}])"', displayExpected: "true" },
      { args: ["(("], expected: false, isHidden: true, displayInput: 's = "(("', displayExpected: "false" },
    ],
  },
  {
    slug: "sliding-window-maximum",
    title: "Sliding Window Maximum",
    topic: "Queues",
    difficulty: "HARD",
    description:
      "You are given an array of integers `nums`, and a sliding window of size `k` moving from the very left to the very right. Return the max sliding window as an array.",
    constraints: ["1 <= nums.length <= 10^5", "1 <= k <= nums.length"],
    examples: [
      {
        input: "nums = [1,3,-1,-3,5,3,6,7], k = 3",
        output: "[3,3,5,5,6,7]",
      },
    ],
    hints: [
      "Using a heap takes O(n log k); can you achieve O(n)?",
      "Use a monotonic decreasing deque storing indices of potentially maximal elements.",
      "Pop indices out of the window from the front, and pop smaller values from the back before pushing.",
    ],
    functionName: "maxSlidingWindow",
    paramNames: ["nums", "k"],
    paramTypes: ["int[]", "int"],
    returnType: "int[]",
    expectedTime: "O(n)",
    expectedSpace: "O(k)",
    optimalApproach:
      "Monotonic decreasing deque of indices; front always holds the maximum element index for the active window.",
    starterCode: {
      python: `from collections import deque\n\ndef maxSlidingWindow(nums: list[int], k: int) -> list[int]:\n    pass\n`,
      javascript: `function maxSlidingWindow(nums, k) {\n  return [];\n}\n`,
      java: `import java.util.*;\n\nclass Solution {\n    public int[] maxSlidingWindow(int[] nums, int k) {\n        return new int[]{};\n    }\n}\n`,
      cpp: `#include <vector>\n#include <deque>\nusing namespace std;\n\nclass Solution {\npublic:\n    vector<int> maxSlidingWindow(vector<int>& nums, int k) {\n        return {};\n    }\n};\n`,
    },
    testCases: [
      {
        args: [[1, 3, -1, -3, 5, 3, 6, 7], 3],
        expected: [3, 3, 5, 5, 6, 7],
        isHidden: false,
        displayInput: "nums = [1,3,-1,-3,5,3,6,7], k = 3",
        displayExpected: "[3,3,5,5,6,7]",
      },
      {
        args: [[1], 1],
        expected: [1],
        isHidden: false,
        displayInput: "nums = [1], k = 1",
        displayExpected: "[1]",
      },
      {
        args: [[9, 10, 9, -7, -4, -8, 2, -6], 5],
        expected: [10, 10, 9, 2],
        isHidden: true,
        displayInput: "nums = [9,10,9,-7,-4,-8,2,-6], k = 5",
        displayExpected: "[10,10,9,2]",
      },
    ],
  },
  {
    slug: "maximum-depth-of-binary-tree",
    title: "Maximum Depth of Binary Tree",
    topic: "Trees",
    difficulty: "EASY",
    description:
      "Given the `root` of a binary tree (`TreeNode` with `val`, `left`, `right`), return its maximum depth (the number of nodes along the longest path from the root node down to the farthest leaf node).",
    constraints: ["The number of nodes in the tree is in the range [0, 10^4]."],
    examples: [
      { input: "root = [3,9,20,null,null,15,7]", output: "3" },
      { input: "root = [1,null,2]", output: "2" },
    ],
    hints: [
      "What is the depth of an empty tree?",
      "Recursively compute `1 + max(depth(left), depth(right))`.",
    ],
    functionName: "maxDepth",
    paramNames: ["root"],
    paramTypes: ["TreeNode"],
    returnType: "int",
    expectedTime: "O(n)",
    expectedSpace: "O(h)",
    optimalApproach: "DFS recursion returning `1 + max(maxDepth(root.left), maxDepth(root.right))`, or BFS level count.",
    starterCode: {
      python: `# class TreeNode:\n#     def __init__(self, val=0, left=None, right=None):\n#         self.val = val\n#         self.left = left\n#         self.right = right\n\ndef maxDepth(root) -> int:\n    pass\n`,
      javascript: `function maxDepth(root) {\n  return 0;\n}\n`,
      java: `class Solution {\n    public int maxDepth(TreeNode root) {\n        return 0;\n    }\n}\n`,
      cpp: `class Solution {\npublic:\n    int maxDepth(TreeNode* root) {\n        return 0;\n    }\n};\n`,
    },
    testCases: [
      {
        args: [[3, 9, 20, null, null, 15, 7]],
        expected: 3,
        isHidden: false,
        displayInput: "root = [3,9,20,null,null,15,7]",
        displayExpected: "3",
      },
      {
        args: [[1, null, 2]],
        expected: 2,
        isHidden: false,
        displayInput: "root = [1,null,2]",
        displayExpected: "2",
      },
      {
        args: [[]],
        expected: 0,
        isHidden: true,
        displayInput: "root = []",
        displayExpected: "0",
      },
    ],
  },
  {
    slug: "validate-binary-search-tree",
    title: "Validate Binary Search Tree",
    topic: "Binary Search Trees",
    difficulty: "MEDIUM",
    description:
      "Given the `root` of a binary tree, determine if it is a valid binary search tree (BST). A valid BST requires every node in the left subtree to be strictly less than the node's key and every node in the right subtree to be strictly greater.",
    constraints: ["The number of nodes in the tree is in the range [1, 10^4]."],
    examples: [
      { input: "root = [2,1,3]", output: "true" },
      { input: "root = [5,1,4,null,null,3,6]", output: "false" },
    ],
    hints: [
      "Checking only `left.val < root.val < right.val` is insufficient — consider grandchildren!",
      "Pass allowable `(minVal, maxVal)` bounds down recursion, or verify an inorder traversal is strictly increasing.",
    ],
    functionName: "isValidBST",
    paramNames: ["root"],
    paramTypes: ["TreeNode"],
    returnType: "boolean",
    expectedTime: "O(n)",
    expectedSpace: "O(h)",
    optimalApproach:
      "Top-down range validation passing `(low, high)` bounds (using 64-bit/null infinities) or iterative inorder traversal.",
    starterCode: {
      python: `def isValidBST(root) -> bool:\n    pass\n`,
      javascript: `function isValidBST(root) {\n  return false;\n}\n`,
      java: `class Solution {\n    public boolean isValidBST(TreeNode root) {\n        return false;\n    }\n}\n`,
      cpp: `class Solution {\npublic:\n    bool isValidBST(TreeNode* root) {\n        return false;\n    }\n};\n`,
    },
    testCases: [
      { args: [[2, 1, 3]], expected: true, isHidden: false, displayInput: "root = [2,1,3]", displayExpected: "true" },
      {
        args: [[5, 1, 4, null, null, 3, 6]],
        expected: false,
        isHidden: false,
        displayInput: "root = [5,1,4,null,null,3,6]",
        displayExpected: "false",
      },
      {
        args: [[5, 4, 6, null, null, 3, 7]],
        expected: false,
        isHidden: true,
        displayInput: "root = [5,4,6,null,null,3,7]",
        displayExpected: "false",
      },
    ],
  },
  {
    slug: "kth-largest-element-in-an-array",
    title: "Kth Largest Element in an Array",
    topic: "Heaps",
    difficulty: "MEDIUM",
    description:
      "Given an integer array `nums` and an integer `k`, return the `k`-th largest element in the array (not the k-th distinct element).",
    constraints: ["1 <= k <= nums.length <= 10^5", "-10^4 <= nums[i] <= 10^4"],
    examples: [
      { input: "nums = [3,2,1,5,6,4], k = 2", output: "5" },
      { input: "nums = [3,2,3,1,2,4,5,5,6], k = 4", output: "4" },
    ],
    hints: [
      "Sorting takes O(n log n). Can you maintain only the top `k` elements?",
      "Keep a min-heap of size `k`; whenever size exceeds `k`, pop the smallest element.",
    ],
    functionName: "findKthLargest",
    paramNames: ["nums", "k"],
    paramTypes: ["int[]", "int"],
    returnType: "int",
    expectedTime: "O(n log k)",
    expectedSpace: "O(k)",
    optimalApproach:
      "Min-heap of capacity k (O(n log k)) or Quickselect (O(n) average).",
    starterCode: {
      python: `import heapq\n\ndef findKthLargest(nums: list[int], k: int) -> int:\n    pass\n`,
      javascript: `function findKthLargest(nums, k) {\n  return 0;\n}\n`,
      java: `import java.util.*;\n\nclass Solution {\n    public int findKthLargest(int[] nums, int k) {\n        return 0;\n    }\n}\n`,
      cpp: `#include <vector>\n#include <queue>\nusing namespace std;\n\nclass Solution {\npublic:\n    int findKthLargest(vector<int>& nums, int k) {\n        return 0;\n    }\n};\n`,
    },
    testCases: [
      { args: [[3, 2, 1, 5, 6, 4], 2], expected: 5, isHidden: false, displayInput: "nums = [3,2,1,5,6,4], k = 2", displayExpected: "5" },
      { args: [[3, 2, 3, 1, 2, 4, 5, 5, 6], 4], expected: 4, isHidden: false, displayInput: "nums = [3,2,3,1,2,4,5,5,6], k = 4", displayExpected: "4" },
      { args: [[1], 1], expected: 1, isHidden: true, displayInput: "nums = [1], k = 1", displayExpected: "1" },
    ],
  },
  {
    slug: "number-of-islands",
    title: "Number of Islands",
    topic: "Graphs",
    difficulty: "MEDIUM",
    description:
      "Given an `m x n` 2D binary grid `grid` which represents a map of `'1'`s (land) and `'0'`s (water), return the number of islands. An island is surrounded by water and formed by connecting adjacent lands horizontally or vertically.",
    constraints: ["1 <= m, n <= 300", "grid[i][j] is '0' or '1'."],
    examples: [
      {
        input: 'grid = [["1","1","0","0","0"],["1","1","0","0","0"],["0","0","1","0","0"],["0","0","0","1","1"]]',
        output: "3",
      },
    ],
    hints: [
      "Iterate through every cell; when you see `'1'`, increment island count and flood-fill its connected component.",
      "Use DFS or BFS marking visited land cells as `'0'` (or tracked in a visited set).",
    ],
    functionName: "numIslands",
    paramNames: ["grid"],
    paramTypes: ["char[][]"],
    returnType: "int",
    expectedTime: "O(m * n)",
    expectedSpace: "O(m * n)",
    optimalApproach: "DFS/BFS flood-fill from each unvisited land cell `'1'`, marking connected cells visited.",
    starterCode: {
      python: `def numIslands(grid: list[list[str]]) -> int:\n    pass\n`,
      javascript: `function numIslands(grid) {\n  return 0;\n}\n`,
      java: `class Solution {\n    public int numIslands(char[][] grid) {\n        return 0;\n    }\n}\n`,
      cpp: `#include <vector>\nusing namespace std;\n\nclass Solution {\npublic:\n    int numIslands(vector<vector<char>>& grid) {\n        return 0;\n    }\n};\n`,
    },
    testCases: [
      {
        args: [[["1", "1", "0", "0", "0"], ["1", "1", "0", "0", "0"], ["0", "0", "1", "0", "0"], ["0", "0", "0", "1", "1"]]],
        expected: 3,
        isHidden: false,
        displayInput: "4x5 grid with 3 islands",
        displayExpected: "3",
      },
      {
        args: [[["1", "1", "1"], ["0", "1", "0"], ["1", "1", "1"]]],
        expected: 1,
        isHidden: true,
        displayInput: "3x3 H-shaped island",
        displayExpected: "1",
      },
    ],
  },
  {
    slug: "course-schedule",
    title: "Course Schedule",
    topic: "Graphs",
    difficulty: "MEDIUM",
    description:
      "There are a total of `numCourses` courses labeled from `0` to `numCourses - 1`. You are given an array `prerequisites` where `prerequisites[i] = [ai, bi]` indicates that you must take course `bi` first if you want to take course `ai`. Return `true` if you can finish all courses.",
    constraints: ["1 <= numCourses <= 2000", "0 <= prerequisites.length <= 5000"],
    examples: [
      { input: "numCourses = 2, prerequisites = [[1,0]]", output: "true" },
      { input: "numCourses = 2, prerequisites = [[1,0],[0,1]]", output: "false" },
    ],
    hints: [
      "Model courses and prerequisites as a directed graph. When is it impossible to finish?",
      "Use Kahn's topological sort (BFS with in-degrees) or 3-state DFS to detect cycles.",
    ],
    functionName: "canFinish",
    paramNames: ["numCourses", "prerequisites"],
    paramTypes: ["int", "int[][]"],
    returnType: "boolean",
    expectedTime: "O(V + E)",
    expectedSpace: "O(V + E)",
    optimalApproach: "Cycle detection in directed graph via Kahn's BFS topological sort or 3-color DFS.",
    starterCode: {
      python: `def canFinish(numCourses: int, prerequisites: list[list[int]]) -> bool:\n    pass\n`,
      javascript: `function canFinish(numCourses, prerequisites) {\n  return false;\n}\n`,
      java: `import java.util.*;\n\nclass Solution {\n    public boolean canFinish(int numCourses, int[][] prerequisites) {\n        return false;\n    }\n}\n`,
      cpp: `#include <vector>\nusing namespace std;\n\nclass Solution {\npublic:\n    bool canFinish(int numCourses, vector<vector<int>>& prerequisites) {\n        return false;\n    }\n};\n`,
    },
    testCases: [
      {
        args: [2, [[1, 0]]],
        expected: true,
        isHidden: false,
        displayInput: "numCourses = 2, prerequisites = [[1,0]]",
        displayExpected: "true",
      },
      {
        args: [2, [[1, 0], [0, 1]]],
        expected: false,
        isHidden: false,
        displayInput: "numCourses = 2, prerequisites = [[1,0],[0,1]]",
        displayExpected: "false",
      },
      {
        args: [4, [[1, 0], [2, 1], [3, 2]]],
        expected: true,
        isHidden: true,
        displayInput: "numCourses = 4, linear chain",
        displayExpected: "true",
      },
    ],
  },
  {
    slug: "jump-game",
    title: "Jump Game",
    topic: "Greedy Algorithms",
    difficulty: "MEDIUM",
    description:
      "You are given an integer array `nums`. You are initially positioned at the array's first index, and each element in the array represents your maximum jump length at that position. Return `true` if you can reach the last index, or `false` otherwise.",
    constraints: ["1 <= nums.length <= 10^4", "0 <= nums[i] <= 10^5"],
    examples: [
      { input: "nums = [2,3,1,1,4]", output: "true" },
      { input: "nums = [3,2,1,0,4]", output: "false" },
    ],
    hints: [
      "Track the farthest reachable index `maxReach` as you scan left to right.",
      "If you reach an index `i > maxReach`, you are stuck and can return `false`.",
    ],
    functionName: "canJump",
    paramNames: ["nums"],
    paramTypes: ["int[]"],
    returnType: "boolean",
    expectedTime: "O(n)",
    expectedSpace: "O(1)",
    optimalApproach: "Greedy scan tracking `maxReach = max(maxReach, i + nums[i])` while `i <= maxReach`.",
    starterCode: {
      python: `def canJump(nums: list[int]) -> bool:\n    pass\n`,
      javascript: `function canJump(nums) {\n  return false;\n}\n`,
      java: `class Solution {\n    public boolean canJump(int[] nums) {\n        return false;\n    }\n}\n`,
      cpp: `#include <vector>\nusing namespace std;\n\nclass Solution {\npublic:\n    bool canJump(vector<int>& nums) {\n        return false;\n    }\n};\n`,
    },
    testCases: [
      { args: [[2, 3, 1, 1, 4]], expected: true, isHidden: false, displayInput: "nums = [2,3,1,1,4]", displayExpected: "true" },
      { args: [[3, 2, 1, 0, 4]], expected: false, isHidden: false, displayInput: "nums = [3,2,1,0,4]", displayExpected: "false" },
      { args: [[0]], expected: true, isHidden: true, displayInput: "nums = [0]", displayExpected: "true" },
    ],
  },
  {
    slug: "climbing-stairs",
    title: "Climbing Stairs",
    topic: "Dynamic Programming",
    difficulty: "EASY",
    description:
      "You are climbing a staircase. It takes `n` steps to reach the top. Each time you can either climb 1 or 2 steps. In how many distinct ways can you climb to the top?",
    constraints: ["1 <= n <= 45"],
    examples: [
      { input: "n = 2", output: "2" },
      { input: "n = 3", output: "3" },
    ],
    hints: [
      "To reach step `i`, you came from `i - 1` or `i - 2`.",
      "Only the last two DP values are needed, giving O(1) space.",
    ],
    functionName: "climbStairs",
    paramNames: ["n"],
    paramTypes: ["int"],
    returnType: "int",
    expectedTime: "O(n)",
    expectedSpace: "O(1)",
    optimalApproach: "Iterative Fibonacci DP with two rolling variables.",
    starterCode: {
      python: `def climbStairs(n: int) -> int:\n    pass\n`,
      javascript: `function climbStairs(n) {\n  return 0;\n}\n`,
      java: `class Solution {\n    public int climbStairs(int n) {\n        return 0;\n    }\n}\n`,
      cpp: `class Solution {\npublic:\n    int climbStairs(int n) {\n        return 0;\n    }\n};\n`,
    },
    testCases: [
      { args: [2], expected: 2, isHidden: false, displayInput: "n = 2", displayExpected: "2" },
      { args: [3], expected: 3, isHidden: false, displayInput: "n = 3", displayExpected: "3" },
      { args: [10], expected: 89, isHidden: true, displayInput: "n = 10", displayExpected: "89" },
    ],
  },
  {
    slug: "coin-change",
    title: "Coin Change",
    topic: "Dynamic Programming",
    difficulty: "MEDIUM",
    description:
      "You are given an integer array `coins` representing coins of different denominations and an integer `amount`. Return the fewest number of coins needed to make up that amount, or `-1` if that amount cannot be made up.",
    constraints: ["1 <= coins.length <= 12", "0 <= amount <= 10^4"],
    examples: [
      { input: "coins = [1,2,5], amount = 11", output: "3", explanation: "11 = 5 + 5 + 1" },
      { input: "coins = [2], amount = 3", output: "-1" },
    ],
    hints: [
      "Greedy (always taking the largest coin) fails on inputs like `[1, 3, 4]`, amount `6`.",
      "Let `dp[a]` be the minimum coins for amount `a`; transition `dp[a] = min(dp[a], 1 + dp[a - c])`.",
    ],
    functionName: "coinChange",
    paramNames: ["coins", "amount"],
    paramTypes: ["int[]", "int"],
    returnType: "int",
    expectedTime: "O(amount * coins.length)",
    expectedSpace: "O(amount)",
    optimalApproach: "Bottom-up 1D DP array of size `amount + 1` initialized to `amount + 1`.",
    starterCode: {
      python: `def coinChange(coins: list[int], amount: int) -> int:\n    pass\n`,
      javascript: `function coinChange(coins, amount) {\n  return -1;\n}\n`,
      java: `import java.util.*;\n\nclass Solution {\n    public int coinChange(int[] coins, int amount) {\n        return -1;\n    }\n}\n`,
      cpp: `#include <vector>\nusing namespace std;\n\nclass Solution {\npublic:\n    int coinChange(vector<int>& coins, int amount) {\n        return -1;\n    }\n};\n`,
    },
    testCases: [
      { args: [[1, 2, 5], 11], expected: 3, isHidden: false, displayInput: "coins = [1,2,5], amount = 11", displayExpected: "3" },
      { args: [[2], 3], expected: -1, isHidden: false, displayInput: "coins = [2], amount = 3", displayExpected: "-1" },
      { args: [[1, 3, 4], 6], expected: 2, isHidden: true, displayInput: "coins = [1,3,4], amount = 6", displayExpected: "2" },
      { args: [[1], 0], expected: 0, isHidden: true, displayInput: "coins = [1], amount = 0", displayExpected: "0" },
    ],
  },
  {
    slug: "edit-distance",
    title: "Edit Distance",
    topic: "Dynamic Programming",
    difficulty: "HARD",
    description:
      "Given two strings `word1` and `word2`, return the minimum number of operations (insert, delete, or replace a character) required to convert `word1` to `word2`.",
    constraints: ["0 <= word1.length, word2.length <= 500"],
    examples: [
      { input: 'word1 = "horse", word2 = "ros"', output: "3" },
      { input: 'word1 = "intention", word2 = "execution"', output: "5" },
    ],
    hints: [
      "Define `dp[i][j]` as the edit distance between `word1[0..i)` and `word2[0..j)`.",
      "If characters match, `dp[i][j] = dp[i-1][j-1]`; otherwise `1 + min(insert, delete, replace)`.",
    ],
    functionName: "minDistance",
    paramNames: ["word1", "word2"],
    paramTypes: ["string", "string"],
    returnType: "int",
    expectedTime: "O(m * n)",
    expectedSpace: "O(min(m, n))",
    optimalApproach: "Levenshtein 2D DP (optimizable to 1D row rolling array).",
    starterCode: {
      python: `def minDistance(word1: str, word2: str) -> int:\n    pass\n`,
      javascript: `function minDistance(word1, word2) {\n  return 0;\n}\n`,
      java: `class Solution {\n    public int minDistance(String word1, String word2) {\n        return 0;\n    }\n}\n`,
      cpp: `#include <string>\nusing namespace std;\n\nclass Solution {\npublic:\n    int minDistance(string word1, string word2) {\n        return 0;\n    }\n};\n`,
    },
    testCases: [
      { args: ["horse", "ros"], expected: 3, isHidden: false, displayInput: 'word1 = "horse", word2 = "ros"', displayExpected: "3" },
      { args: ["intention", "execution"], expected: 5, isHidden: false, displayInput: 'word1 = "intention", word2 = "execution"', displayExpected: "5" },
      { args: ["", "abc"], expected: 3, isHidden: true, displayInput: 'word1 = "", word2 = "abc"', displayExpected: "3" },
    ],
  },
  {
    slug: "single-number",
    title: "Single Number",
    topic: "Bit Manipulation",
    difficulty: "EASY",
    description:
      "Given a non-empty array of integers `nums`, every element appears twice except for one. Find that single one. You must implement a solution with linear runtime complexity and use only constant extra space.",
    constraints: ["1 <= nums.length <= 3 * 10^4"],
    examples: [
      { input: "nums = [2,2,1]", output: "1" },
      { input: "nums = [4,1,2,1,2]", output: "4" },
    ],
    hints: [
      "What happens when you XOR a number with itself (`x ^ x`)?",
      "XOR is commutative and associative: `a ^ b ^ a = b`.",
    ],
    functionName: "singleNumber",
    paramNames: ["nums"],
    paramTypes: ["int[]"],
    returnType: "int",
    expectedTime: "O(n)",
    expectedSpace: "O(1)",
    optimalApproach: "Accumulate XOR across all elements; paired values cancel to 0, leaving the unique value.",
    starterCode: {
      python: `def singleNumber(nums: list[int]) -> int:\n    pass\n`,
      javascript: `function singleNumber(nums) {\n  return 0;\n}\n`,
      java: `class Solution {\n    public int singleNumber(int[] nums) {\n        return 0;\n    }\n}\n`,
      cpp: `#include <vector>\nusing namespace std;\n\nclass Solution {\npublic:\n    int singleNumber(vector<int>& nums) {\n        return 0;\n    }\n};\n`,
    },
    testCases: [
      { args: [[2, 2, 1]], expected: 1, isHidden: false, displayInput: "nums = [2,2,1]", displayExpected: "1" },
      { args: [[4, 1, 2, 1, 2]], expected: 4, isHidden: false, displayInput: "nums = [4,1,2,1,2]", displayExpected: "4" },
      { args: [[99]], expected: 99, isHidden: true, displayInput: "nums = [99]", displayExpected: "99" },
    ],
  },
];
