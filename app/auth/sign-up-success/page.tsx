import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function Page() {
  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">Bedankt voor je registratie!</CardTitle>
              <CardDescription>Controleer je e-mail om je account te bevestigen</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Je hebt je succesvol geregistreerd. Klik op de link in de bevestigingsmail
                om je account te activeren. Daarna kun je inloggen, lijstjes maken en stemmen.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
