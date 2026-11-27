// Προσωρινή αρχική σελίδα. Την αντικαθιστά το branch `frontend` (Welcome + demo login).
export default function Home() {
  return (
    <main id="main" className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-4xl font-bold">UNIFY</h1>
      <p className="text-xl">Διαφορετικές ικανότητες. Μία συζήτηση.</p>
      <p className="max-w-prose opacity-80">
        Σε κατασκευή. Δες το README.md για την ιδέα και το πώς δουλεύουμε σε 3 branches.
      </p>
    </main>
  );
}
