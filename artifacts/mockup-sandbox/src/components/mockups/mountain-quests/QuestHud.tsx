import { Backpack, Bell, Compass, Gem, Map, ScrollText, Shield, Swords, UserRound } from "lucide-react";
import "./_group.css";

const Nav = ({ active = "Quests" }: { active?: string }) => (
  <nav className="mt-auto grid grid-cols-5 gap-1 border-t border-[#3a2a52] bg-[#100a18] px-2 pb-3 pt-2">
    {[
      [Compass, "Explore"], [Backpack, "Inventory"], [ScrollText, "Quests"], [Swords, "Battle"], [Map, "Maps"],
    ].map(([Icon, label]) => {
      const I = Icon as typeof Compass;
      const on = active === label;
      return <button key={String(label)} className={`flex flex-col items-center gap-1 rounded-lg py-2 text-[9px] font-bold uppercase tracking-wider ${on ? "bg-[#2c1f40] text-[#f0d070]" : "text-[#6a5880]"}`} onClick={() => undefined}><I size={17} strokeWidth={on ? 2.5 : 1.7}/><span>{String(label)}</span></button>;
    })}
  </nav>
);

export function QuestHud() {
  return <main className="mq-root mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col overflow-hidden">
    <header className="border-b border-[#3a2a52] bg-[#110a1b]/95 px-4 pb-3 pt-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3"><div className="grid h-11 w-11 place-items-center rounded-full border-2 border-[#c9a84c] bg-[#2c1f40] text-[#f0d070]"><UserRound size={22}/></div><div><p className="mq-display text-[12px] text-[#f0d070]">KORVAN • LVL 27</p><p className="text-[10px] text-[#a493b8]">Warden of the Moon Pass</p></div></div>
        <div className="flex items-center gap-3 text-[#a493b8]"><Bell size={17}/><div className="text-right"><p className="text-[10px]">RUBIES</p><p className="font-mono text-[12px] text-[#f0d070]">1,284</p></div><Gem size={16} className="text-[#c53a36]"/></div>
      </div>
      <div className="mt-3 space-y-2">
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-[#a493b8]"><span>Energy</span><span className="text-[#65b3f0]">72 / 100</span></div><div className="mq-gembar"><span className="w-[72%] bg-[#3e7fd0]"/></div>
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-[#a493b8]"><span className="flex items-center gap-1 text-[#f0d070]"><ScrollText size={12}/> Quest points</span><span className="text-[#f0d070]">2 / 3 <b className="ml-2 text-[#c9a84c]">+1 in 2:43:18</b></span></div><div className="mq-gembar"><span className="w-2/3 bg-[#e8bc45]"/></div>
      </div>
    </header>
    <section className="relative flex min-h-0 flex-1 flex-col justify-end overflow-hidden bg-[radial-gradient(ellipse_at_50%_45%,#34244a_0%,#171022_48%,#0b0710_100%)] px-4 pb-5 pt-12">
      <div className="absolute inset-x-0 top-14 text-center opacity-30"><Shield className="mx-auto h-24 w-24 text-[#c9a84c]" strokeWidth={.7}/><p className="mq-display mt-2 text-[11px] tracking-[.35em] text-[#f0d070]">MOONLIT PASS</p></div>
      <div className="relative space-y-2"><div className="flex justify-between text-[10px] uppercase tracking-[.2em] text-[#6a5880]"><span>Active expedition</span><span>14:22</span></div><div className="mq-panel rounded-xl p-3"><div className="flex items-center justify-between"><div><p className="mq-display text-sm text-[#f2e6cf]">The Sapphire Ravine</p><p className="mt-1 text-[10px] text-[#a493b8]">Exploring • gather chance stabilized</p></div><button className="mq-button rounded-md px-3 py-2 text-[10px] font-black tracking-wider">VIEW MAP</button></div></div></div>
    </section>
    <Nav active="Quests"/>
  </main>;
}