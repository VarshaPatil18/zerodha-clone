import { useEffect, useState } from "react";
import { CategoryScale, Chart, Filler, LinearScale, LineElement, PointElement, Tooltip } from "chart.js";
import { Line } from "react-chartjs-2";
import { api } from "../lib/api";
import { rupees } from "../lib/money";

Chart.register(CategoryScale, LinearScale, LineElement, PointElement, Filler, Tooltip);

const clock = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const options = {
  animation: false,
  maintainAspectRatio: false,
  interaction: { intersect: false, mode: "index" },
  plugins: { tooltip: { displayColors: false, callbacks: { label: (item) => rupees(item.raw) } } },
  scales: {
    x: { grid: { display: false }, ticks: { maxTicksLimit: 5, maxRotation: 0 } },
    y: { ticks: { maxTicksLimit: 4, callback: (value) => rupees(value) } },
  },
};

export default function PriceChart({ symbol }) {
  const [points, setPoints] = useState(null);
  useEffect(() => {
    let current = true;
    api(`/market/${encodeURIComponent(symbol)}/history`).then(
      (loaded) => current && setPoints(loaded),
      () => current && setPoints([]),
    );
    return () => {
      current = false;
    };
  }, [symbol]);

  if (points?.length === 0) return <p className="chart empty">The chart could not be loaded.</p>;
  return (
    <div className="chart" role="img" aria-label={`${symbol} price over the last hour`}>
      {points && (
        <Line
          options={options}
          data={{
            labels: points.map((p) => clock.format(p.time)),
            datasets: [{ data: points.map((p) => p.price), borderColor: "#1f4fd1", backgroundColor: "rgba(31,79,209,.08)", borderWidth: 2, pointRadius: 0, fill: true, tension: 0.2 }],
          }}
        />
      )}
    </div>
  );
}
