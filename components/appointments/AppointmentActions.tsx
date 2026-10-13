import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { cancelAppointment } from "@/lib/server/actions/appointments";

/** Edit + cancel buttons for a planned appointment (secretariat / gérant). */
export function AppointmentActions({ id }: { id: number }) {
  return (
    <>
      <Button href={`/agenda/${id}`} variant="secondary" size="sm" aria-label="Modifier le rendez-vous">
        <Pencil aria-hidden="true" className="size-3.5" />
        Modifier
      </Button>
      <form action={cancelAppointment}>
        <input type="hidden" name="id" value={id} />
        <SubmitButton variant="danger" confirm="Annuler ce rendez-vous ?" pendingLabel="Annulation…" className="h-9 px-3.5">
          Annuler
        </SubmitButton>
      </form>
    </>
  );
}
