// Tabs whose module isn't built yet say so plainly instead of showing a fake screen.
import { Link } from 'react-router-dom';

export default function Upcoming({ title, phase }: { title: string; phase: string }) {
  return (
    <main className="screen">
      <h1 className="mat">{title}</h1>
      <section className="glass card empty ticks mat" style={{ ['--i' as string]: 1 }}>
        <h2>Not built yet</h2>
        <p className="sub">
          This tab is the next part of Habito to be built: {phase}. Your profile and targets are already saved, so it will plan from
          them as soon as it lands.
        </p>
        <Link className="btn sm" to="/">
          Back to today
        </Link>
      </section>
    </main>
  );
}
