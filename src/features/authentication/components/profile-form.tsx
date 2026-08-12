"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/field";
import { apiClient, ApiError } from "@/lib/api-client";

export interface ProfileFormInitial {
  name: string;
  professionalTitle: string;
  summary: string;
  skills: string[];
  experienceYears: number;
}

export function ProfileForm({ initial }: { initial: ProfileFormInitial }) {
  const router = useRouter();
  const [values, setValues] = useState({
    name: initial.name,
    professionalTitle: initial.professionalTitle,
    summary: initial.summary,
    skills: initial.skills.join(", "),
    experienceYears: String(initial.experienceYears),
  });
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await apiClient.put("/api/users/profile", {
        name: values.name,
        professionalTitle: values.professionalTitle,
        summary: values.summary,
        skills: values.skills.split(",").map((skill) => skill.trim()).filter(Boolean),
        experienceYears: Number(values.experienceYears) || 0,
      });
      toast.success("Profile updated");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not save profile");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardContent className="grid gap-4 pt-5 md:grid-cols-2">
        <div>
          <Label htmlFor="name">Display name</Label>
          <Input id="name" value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} />
        </div>
        <div>
          <Label htmlFor="title">Target role</Label>
          <Input
            id="title"
            placeholder="Full Stack Engineer"
            value={values.professionalTitle}
            onChange={(event) => setValues({ ...values, professionalTitle: event.target.value })}
          />
        </div>
        <div className="md:col-span-2">
          <Label htmlFor="summary">Professional summary</Label>
          <Textarea
            id="summary"
            placeholder="What you build, the impact you have delivered and the stack you own."
            value={values.summary}
            onChange={(event) => setValues({ ...values, summary: event.target.value })}
          />
        </div>
        <div>
          <Label htmlFor="skills">Skills (comma separated)</Label>
          <Input id="skills" value={values.skills} onChange={(event) => setValues({ ...values, skills: event.target.value })} />
        </div>
        <div>
          <Label htmlFor="experience">Years of experience</Label>
          <Input
            id="experience"
            type="number"
            min={0}
            max={60}
            step="0.5"
            value={values.experienceYears}
            onChange={(event) => setValues({ ...values, experienceYears: event.target.value })}
          />
        </div>
        <div className="md:col-span-2">
          <Button loading={saving} onClick={save}>Save profile</Button>
        </div>
      </CardContent>
    </Card>
  );
}
