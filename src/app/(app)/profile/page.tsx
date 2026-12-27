"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Save, User, GitBranch } from "lucide-react";
import { AlertBanner, Badge, Button, Card, Input, Skeleton, Textarea } from "@/components/ui/primitives";

export default function ProfilePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [headline, setHeadline] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [targetCompany, setTargetCompany] = useState("");
  const [experienceLevel, setExperienceLevel] = useState("Student / Entry-Level");
  const [collegeOrCompany, setCollegeOrCompany] = useState("");
  const [degree, setDegree] = useState("");
  const [languages, setLanguages] = useState("");
  const [bio, setBio] = useState("");
  const [ghConnection, setGhConnection] = useState<{ username: string; scopes: string } | null>(null);
  const [ghRepoCount, setGhRepoCount] = useState(0);

  useEffect(() => {
    Promise.all([
      fetch("/api/profile").then((r) => r.json()),
      fetch("/api/github").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([d, gh]) => {
        if (gh) {
          setGhConnection(gh.connection ?? null);
          setGhRepoCount(gh.importedRepos?.length ?? 0);
        }
        const u = d.user;
        if (!u) return;
        setName(u.name ?? "");
        setEmail(u.email ?? "");
        setHeadline(u.profile?.headline ?? "");
        setTargetRole(u.profile?.targetRole ?? "");
        setTargetCompany(u.profile?.targetCompany ?? "");
        setExperienceLevel(u.profile?.experienceLevel ?? "Student / Entry-Level");
        setCollegeOrCompany(u.profile?.collegeOrCompany ?? "");
        setDegree(u.profile?.degree ?? "");
        setLanguages(
          Array.isArray(u.profile?.primaryLanguages)
            ? u.profile.primaryLanguages.join(", ")
            : ""
        );
        setBio(u.profile?.bio ?? "");
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          headline: headline || null,
          targetRole: targetRole || null,
          targetCompany: targetCompany || null,
          experienceLevel,
          collegeOrCompany: collegeOrCompany || null,
          degree: degree || null,
          primaryLanguages: languages
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          bio: bio || null,
        }),
      });
      if (res.ok) {
        setNotice({ tone: "success", text: "Profile updated." });
      } else {
        const d = await res.json();
        setNotice({ tone: "error", text: d.error || "Update failed." });
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Skeleton className="h-96" />;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <User className="h-6 w-6 text-indigo-400" /> Candidate Profile
        </h1>
        <p className="text-sm text-muted mt-1">
          Keep your target role, academic/work background, and primary languages up to date.
        </p>
      </div>

      {notice && <AlertBanner tone={notice.tone} message={notice.text} />}

      <Card className="p-6">
        <form onSubmit={handleSave} className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-medium text-muted">Full Name</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label className="text-xs font-medium text-muted">Email</label>
            <Input value={email} disabled className="opacity-70" />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-medium text-muted">Headline</label>
            <Input
              placeholder="Final-year CS undergrad targeting backend roles"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted">Target Role</label>
            <Input value={targetRole} onChange={(e) => setTargetRole(e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-medium text-muted">Target Company</label>
            <Input value={targetCompany} onChange={(e) => setTargetCompany(e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-medium text-muted">Experience Level</label>
            <select
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#090e1a] px-3.5 py-2.5 text-sm"
            >
              <option>Student / Entry-Level</option>
              <option>Internship Candidate</option>
              <option>1-3 Years Experience</option>
              <option>Senior / Staff Engineer</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-muted">College or Current Company</label>
            <Input value={collegeOrCompany} onChange={(e) => setCollegeOrCompany(e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-medium text-muted">Degree</label>
            <Input value={degree} onChange={(e) => setDegree(e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-medium text-muted">Primary Languages</label>
            <Input
              placeholder="Java, Python, TypeScript"
              value={languages}
              onChange={(e) => setLanguages(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-medium text-muted">Short Bio</label>
            <Textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} />
          </div>
          <div className="sm:col-span-2 pt-2">
            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save Profile"}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-slate-800 flex items-center justify-center text-slate-200">
            <GitBranch className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="font-semibold text-sm">GitHub Repository Integration</p>
              <Badge tone={ghConnection ? "emerald" : "default"}>
                {ghConnection ? `@${ghConnection.username}` : "Not connected"}
              </Badge>
            </div>
            <p className="text-xs text-muted">
              {ghRepoCount} analyzed repository(s) available for project-based interviews.
            </p>
          </div>
        </div>
        <Link href="/resume?tab=github">
          <Button size="sm" variant="outline">
            Manage Repositories
          </Button>
        </Link>
      </Card>
    </div>
  );
}
