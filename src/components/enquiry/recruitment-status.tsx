import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import {
  createRecruitmentCandidate,
  listRecruitmentCandidates,
  updateRecruitmentStatus,
} from "@/lib/server-functions";
import {
  MEDICAL_REPORT_LABELS,
  MEDICAL_REPORT_STATUSES,
  OFFER_LETTER_LABELS,
  OFFER_LETTER_STATUSES,
  RECRUITMENT_OCCUPATION_LABELS,
  RECRUITMENT_OCCUPATIONS,
  SHORTLISTED_LABELS,
  SHORTLISTED_STATUSES,
  VISA_LABELS,
  VISA_STATUSES,
  type MedicalReportStatus,
  type OfferLetterStatus,
  type RecruitmentCandidate,
  type RecruitmentCandidateInput,
  type RecruitmentOccupation,
  type RecruitmentStatusUpdate,
  type ShortlistedStatus,
  type VisaStatus,
} from "@/lib/recruitment";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePermissions } from "@/components/enquiry/app-shell";

const recruitmentQueryKey = ["recruitment-candidates"] as const;
const initialCandidate: RecruitmentCandidateInput = {
  name: "",
  occupation: "helper",
};

export function RecruitmentStatus() {
  const queryClient = useQueryClient();
  const { isAdmin } = usePermissions();
  const [addingCandidate, setAddingCandidate] = useState(false);
  const [candidateForm, setCandidateForm] = useState<RecruitmentCandidateInput>(initialCandidate);
  const candidatesQuery = useQuery({
    queryKey: recruitmentQueryKey,
    queryFn: () => listRecruitmentCandidates(),
  });

  const createMutation = useMutation({
    mutationFn: (input: RecruitmentCandidateInput) => createRecruitmentCandidate({ data: input }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: recruitmentQueryKey });
      setAddingCandidate(false);
      setCandidateForm(initialCandidate);
    },
  });

  const statusMutation = useMutation({
    mutationFn: (update: RecruitmentStatusUpdate) => updateRecruitmentStatus({ data: update }),
    onMutate: async (update) => {
      await queryClient.cancelQueries({ queryKey: recruitmentQueryKey });
      const previous = queryClient.getQueryData<RecruitmentCandidate[]>(recruitmentQueryKey);
      queryClient.setQueryData<RecruitmentCandidate[]>(recruitmentQueryKey, (current) =>
        current?.map((candidate) => applyRecruitmentUpdate(candidate, update)),
      );
      return { previous };
    },
    onError: (_error, _update, context) => {
      if (context?.previous) {
        queryClient.setQueryData(recruitmentQueryKey, context.previous);
      }
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: recruitmentQueryKey });
    },
  });

  function submitCandidate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    createMutation.mutate(candidateForm);
  }

  return (
    <div className="space-y-4">
      <section className="sheet overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <div>
            <p className="eyebrow">Hiring tracker</p>
            <h2 className="mt-1 text-lg font-semibold">Recruitment status</h2>
          </div>
          <Button
            variant="signal"
            size="sm"
            disabled={!isAdmin}
            onClick={() => {
              setCandidateForm(initialCandidate);
              setAddingCandidate(true);
            }}
          >
            Add candidate
          </Button>
        </div>

        {candidatesQuery.isPending ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            Loading recruitment records…
          </p>
        ) : candidatesQuery.isError ? (
          <p role="alert" className="p-8 text-center text-sm text-destructive">
            Unable to load recruitment records:{" "}
            {candidatesQuery.error instanceof Error
              ? candidatesQuery.error.message
              : "Unknown server error."}
          </p>
        ) : candidatesQuery.data.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium">No candidates added yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add a candidate to start tracking their recruitment progress.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <caption className="sr-only">Candidate recruitment status</caption>
              <thead>
                <tr className="border-b border-border bg-accent/50 text-left">
                  {[
                    "Name",
                    "Occupation",
                    "Shortlisted",
                    "Offer letter",
                    "Medical report",
                    "Visa",
                  ].map((heading) => (
                    <th key={heading} scope="col" className="eyebrow px-4 py-3 font-normal">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {candidatesQuery.data.map((candidate) => (
                  <tr key={candidate.id} className="hover:bg-accent/30">
                    <th scope="row" className="px-4 py-3 text-left font-semibold">
                      {candidate.name}
                    </th>
                    <td className="px-3 py-2">
                      <RecruitmentSelect
                        label={`Occupation for ${candidate.name}`}
                        value={candidate.occupation}
                        options={RECRUITMENT_OCCUPATIONS}
                        labels={RECRUITMENT_OCCUPATION_LABELS}
                        disabled={statusMutation.isPending || !isAdmin}
                        onChange={(value) =>
                          statusMutation.mutate({
                            id: candidate.id,
                            field: "occupation",
                            value,
                          })
                        }
                      />
                    </td>
                    <td className="px-3 py-2">
                      <RecruitmentSelect
                        label={`Shortlisted status for ${candidate.name}`}
                        value={candidate.shortlisted}
                        options={SHORTLISTED_STATUSES}
                        labels={SHORTLISTED_LABELS}
                        disabled={statusMutation.isPending || !isAdmin}
                        onChange={(value) =>
                          statusMutation.mutate({
                            id: candidate.id,
                            field: "shortlisted",
                            value,
                          })
                        }
                      />
                    </td>
                    <td className="px-3 py-2">
                      <RecruitmentSelect
                        label={`Offer letter status for ${candidate.name}`}
                        value={candidate.offer_letter}
                        options={OFFER_LETTER_STATUSES}
                        labels={OFFER_LETTER_LABELS}
                        disabled={statusMutation.isPending || !isAdmin}
                        onChange={(value) =>
                          statusMutation.mutate({
                            id: candidate.id,
                            field: "offer_letter",
                            value,
                          })
                        }
                      />
                    </td>
                    <td className="px-3 py-2">
                      <RecruitmentSelect
                        label={`Medical report status for ${candidate.name}`}
                        value={candidate.medical_report}
                        options={MEDICAL_REPORT_STATUSES}
                        labels={MEDICAL_REPORT_LABELS}
                        disabled={statusMutation.isPending || !isAdmin}
                        onChange={(value) =>
                          statusMutation.mutate({
                            id: candidate.id,
                            field: "medical_report",
                            value,
                          })
                        }
                      />
                    </td>
                    <td className="px-3 py-2">
                      <RecruitmentSelect
                        label={`Visa status for ${candidate.name}`}
                        value={candidate.visa}
                        options={VISA_STATUSES}
                        labels={VISA_LABELS}
                        disabled={statusMutation.isPending || !isAdmin}
                        onChange={(value) =>
                          statusMutation.mutate({
                            id: candidate.id,
                            field: "visa",
                            value,
                          })
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {statusMutation.isError && (
          <p role="alert" className="border-t border-border p-3 text-sm text-destructive">
            Could not save that status:{" "}
            {statusMutation.error instanceof Error
              ? statusMutation.error.message
              : "Unknown server error."}
          </p>
        )}
        {statusMutation.isPending && (
          <p role="status" className="border-t border-border p-3 text-xs text-muted-foreground">
            Saving recruitment change…
          </p>
        )}
      </section>

      <Dialog open={addingCandidate} onOpenChange={setAddingCandidate}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add recruitment candidate</DialogTitle>
            <DialogDescription>
              Add a name and occupation. New candidates start with the default statuses shown in the
              table.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitCandidate} className="grid gap-4">
            <label className="grid gap-1.5 text-sm">
              Name *
              <Input
                autoFocus
                required
                maxLength={200}
                value={candidateForm.name}
                onChange={(event) =>
                  setCandidateForm({ ...candidateForm, name: event.target.value })
                }
              />
            </label>
            <label className="grid gap-1.5 text-sm">
              Occupation
              <select
                className="field"
                value={candidateForm.occupation}
                onChange={(event) =>
                  setCandidateForm({
                    ...candidateForm,
                    occupation: event.target.value as RecruitmentOccupation,
                  })
                }
              >
                {RECRUITMENT_OCCUPATIONS.map((occupation) => (
                  <option key={occupation} value={occupation}>
                    {RECRUITMENT_OCCUPATION_LABELS[occupation]}
                  </option>
                ))}
              </select>
            </label>
            {createMutation.isError && (
              <p role="alert" className="text-sm text-destructive">
                Unable to add candidate:{" "}
                {createMutation.error instanceof Error
                  ? createMutation.error.message
                  : "Unknown server error."}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setAddingCandidate(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="signal" disabled={createMutation.isPending || !isAdmin}>
                {createMutation.isPending ? "Saving…" : "Add candidate"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function applyRecruitmentUpdate(
  candidate: RecruitmentCandidate,
  update: RecruitmentStatusUpdate,
): RecruitmentCandidate {
  switch (update.field) {
    case "occupation":
      return { ...candidate, occupation: update.value };
    case "shortlisted":
      return { ...candidate, shortlisted: update.value };
    case "offer_letter":
      return { ...candidate, offer_letter: update.value };
    case "medical_report":
      return { ...candidate, medical_report: update.value };
    case "visa":
      return { ...candidate, visa: update.value };
  }
}

function RecruitmentSelect<T extends string>({
  label,
  value,
  options,
  labels,
  disabled,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[];
  labels: Record<T, string>;
  disabled: boolean;
  onChange: (value: T) => void;
}) {
  return (
    <select
      aria-label={label}
      className="field min-w-36"
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value as T)}
    >
      {options.map((option) => (
        <option key={option} value={option}>
          {labels[option]}
        </option>
      ))}
    </select>
  );
}
