import type { Metadata } from "next";
import { Card } from "@/components/ui";
import { ChildForm, NEW_CHILD } from "../child-form";

export const metadata: Metadata = { title: "New profile" };

export default function NewChildPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-6 text-2xl font-bold">New child profile</h1>
      <Card>
        <ChildForm childId={null} initial={NEW_CHILD} />
      </Card>
    </div>
  );
}
