import { Route, Routes } from "react-router-dom";
import { TradingProvider } from "../lib/trading";
import TopBar from "../components/TopBar";
import WatchList from "../components/WatchList";
import Summary from "./Summary";
import Orders from "./Orders";
import Holdings from "./Holdings";
import Funds from "./Funds";
import NotFound from "./NotFound";

export default function Dashboard() {
  return (
    <TradingProvider>
      <TopBar />
      <div className="dashboard">
        <main className="content">
          <Routes>
            <Route index element={<Summary />} />
            <Route path="orders" element={<Orders />} />
            <Route path="holdings" element={<Holdings />} />
            <Route path="funds" element={<Funds />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
        <WatchList />
      </div>
    </TradingProvider>
  );
}
