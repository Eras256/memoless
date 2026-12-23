import PayForm from "./pay-form";

export default function PayPage() {
  return (
    <main className="tool">
      <section className="block block-cobalt page-head" aria-labelledby="page-title">
        <div className="block-inner">
          <p className="badge">Practice mode. No real money.</p>
          <h1 id="page-title">
            Pay this <span className="tilt">invoice.</span>
          </h1>
          <p className="lead">Check the amount and pay. The address already says which invoice it is, so there&apos;s nothing extra to type.</p>
        </div>
      </section>
      <section className="block block-white">
        <div className="block-inner tool-inner">
          <PayForm />
        </div>
      </section>
    </main>
  );
}
