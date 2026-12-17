import LoginForm from "./login-form";

export default function LoginPage() {
  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-brand">
          <span className="brand-mark">S</span>
          <div><strong>SALINKA</strong><span>TRANSPORT ERP</span></div>
        </div>
        <div className="eyebrow">PRIVATE WORKSPACE</div>
        <h1>Welcome back</h1>
        <p>Enter your workspace password to continue.</p>
        <LoginForm />
      </section>
      <span className="login-footer">SALINKA · OPERATIONS &amp; FINANCE</span>
    </main>
  );
}
