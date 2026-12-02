import type { ReactNode } from "react";

type Faq = { question: string; answer: ReactNode };
type FaqSection = { id: string; title: string; faqs: Faq[] };

export function FaqLink({ onClick, active = false }: { onClick: () => void; active?: boolean }) {
  return (
    <button
      type="button"
      className={`faq-link${active ? " is-active" : ""}`}
      onClick={onClick}
      aria-label="Frequently Asked Questions"
      aria-current={active ? "page" : undefined}
      title="Frequently Asked Questions"
    >
      <span className="faq-link-full">Frequently Asked Questions</span>
      <span className="faq-link-short" aria-hidden="true">FAQ</span>
      <span className="faq-link-symbol" aria-hidden="true">?</span>
    </button>
  );
}

const faqSections: FaqSection[] = [
  {
    id: "the-problem",
    title: "The problem",
    faqs: [
      {
        question: "Why is heat a concern at construction sites?",
        answer: "Subang's average afternoon high is 32–34 °C in every month. The appendix estimates about 10,000 people work on Sime Darby Property construction sites, and reports 56 heat-illness cases and two deaths in Malaysia from January to May 2026. Those national figures are context, not a count of incidents on SDP sites.",
      },
      {
        question: "Isn't a shaded rest area enough?",
        answer: "Shade blocks direct sun, but the air can still be around 32–34 °C. The appendix describes current rest areas as often being tents or sheds with fans moving hot air; CoolStop is designed to add directed airflow and evaporative cooling where conditions allow.",
      },
      {
        question: "What do workplace guidelines say?",
        answer: "The appendix says DOSH's 2016 heat-stress guideline recommends controls such as shade and cooling areas, alongside work-rest breaks when heat risk is high. CoolStop is intended to support those measures, not replace an employer's safety duties or professional advice.",
      },
    ],
  },
  {
    id: "where-we-start",
    title: "Where we start",
    faqs: [
      {
        question: "Why start with construction sites?",
        answer: "The proposal prioritises people doing heavy work outdoors, places CoolStop close to the work area, and identifies a potential payer: SDP would buy the unit and a contractor could rent it. The appendix estimates workers' quarters can be about 3 km, or a 40-minute walk, away.",
      },
      {
        question: "Why not start at the mall or a park?",
        answer: "At Lakeside Mall's fountains, the team's field check recorded 78–82% humidity, where evaporative pads are less effective; shoppers can also enter the air-conditioned mall. The appendix places malls, parks, and EV Arena in a later, advertising- or sponsor-funded phase, after testing the construction-site use case.",
      },
      {
        question: "Where will the first unit go?",
        answer: "The proposed pilot site is subject to confirmation with SDP's project team and site-safety approvals. The appendix plans a site visit and agreement on the location and pass marks before installation.",
      },
    ],
  },
  {
    id: "costs-and-business",
    title: "Costs and business",
    faqs: [
      {
        question: "How much does the pilot unit cost?",
        answer: "The appendix estimates RM57,121 for the 24-seat pilot unit, including its equipment, initial site work, checks, 90 days of service, and a 15% contingency. It estimates RM40,074 for each later unit. These are preliminary modelled costs; several items still need supplier quotations.",
      },
      {
        question: "What are the expected ongoing costs?",
        answer: "The estimated operating cost is RM6,497 per unit per year, including monthly service, water-treatment checks, insurance, battery reserve, and relocation allowance. The service-fee scope and some cost inputs remain to be confirmed.",
      },
      {
        question: "Is the proposed RM2,400 monthly contractor rent proven?",
        answer: "No. RM2,400 per month is an untested business-model assumption. At the model's 100-worker assumption, the appendix estimates that a 1.1% productivity gain would offset the rent; neither the rent nor that productivity effect has been validated by the pilot.",
      },
      {
        question: "What happens if the unit is not rented full time?",
        answer: "The financial scenarios are sensitive to utilisation. At 75% rental utilisation, the appendix models a 3.8-year payback for the pilot unit and 2.7 years for later units. It estimates zero net present value at about 57% utilisation for the pilot and 47% for later units, using its stated eight-year life and 8% discount rate.",
      },
      {
        question: "How would the project expand beyond the pilot?",
        answer: "The appendix proposes considering five further units only if every pilot pass mark is met. A later advertising-funded phase is also proposed, but advertiser interest is preliminary: interviews and interest scores are not bookings or proof of demand at Elmina.",
      },
    ],
  },
  {
    id: "the-pilot",
    title: "The pilot",
    faqs: [
      {
        question: "How long is the pilot, and what happens?",
        answer: "The plan is a 90-day test: install and commission the unit, review results at day 30, move it to a second site around the middle of the pilot, and report again at day 90. The appendix's proposed schedule assumes site access, dates, and targets are agreed with SDP.",
      },
      {
        question: "What would count as a successful pilot?",
        answer: "The proposed pass marks include seats at least 3 °C cooler than outside on sunny afternoons, at least 70% worker use on hot afternoons, at least 95% uptime, a one-day move, at least 80% of surveyed workers preferring it, no safety or hygiene incidents, and operating costs on budget. These are proposed targets to agree before the test, not results already achieved.",
      },
      {
        question: "What if a pass mark is missed?",
        answer: "The appendix says a missed mark should be reported, then the team and SDP decide whether to fix the issue or stop. SDP retains the data either way; the proposal does not treat an unmet target as a success.",
      },
      {
        question: "How will the team measure comfort and use?",
        answer: "Temperature and humidity are logged every minute at the seats and outside. Radar counters estimate use without cameras, and the plan includes a picture-card survey in workers' languages plus site safety records for heat complaints and first-aid cases. A before-and-during comparison depends on having baseline records.",
      },
    ],
  },
  {
    id: "cooling-and-comfort",
    title: "Cooling and comfort",
    faqs: [
      {
        question: "How much cooler should it feel?",
        answer: "An ASHRAE 55 comfort calculation in the appendix estimates 30.0 °C perceived conditions in CoolStop versus 34.7 °C in plain shade, for its stated assumptions (33 °C, 60% humidity, seated and lightly clothed). This is a calculation, not a measured health outcome or a promise for every day.",
      },
      {
        question: "What has been measured, and what is still modelled?",
        answer: "A short prototype test recorded air falling from 35.0 °C to 31.2 °C with a wet pad, but the pad water started cold, so that result may overstate performance. A 3.4 °C improvement at seated head height comes from a CFD simulation, not a field measurement. The pilot is intended to measure real seat and outdoor conditions.",
      },
      {
        question: "Does the evaporative cooling work in humid weather?",
        answer: "It works best when the air can absorb more moisture. The proposed controller runs the water pump only when its model predicts at least a 2 °C drop; otherwise, it uses fan-only mode, so people still get shade and a breeze. The appendix estimates about 3–5 °C cooler outlet air on hot afternoons, but around 1–2 °C on very humid conditions.",
      },
      {
        question: "Is CoolStop the same as air-conditioning?",
        answer: "No. It is an open-air shaded rest area with directed airflow and evaporative cooling when suitable. The appendix's comfort calculation estimates a closed 25 °C air-conditioned room feels cooler than CoolStop.",
      },
    ],
  },
  {
    id: "energy-water-structure",
    title: "Energy, water and structure",
    faqs: [
      {
        question: "How is the unit powered?",
        answer: "The proposed unit is off-grid: the model estimates six solar panels generate about 12.41 kWh on an average day against 6.74 kWh of daily use. Those are modelled figures based on average sun-hours and system-loss assumptions, not guaranteed daily output. The unit is not intended to power the construction site.",
      },
      {
        question: "Does it need tap water?",
        answer: "The design collects rainwater from the roof. Its model estimates 66.2 m³ collected and 62.6 m³ used in a normal year, with 910 L of storage across two tanks. The margin is small, so the appendix says the site may need to top up by hose during a long dry spell; the pilot will measure actual use.",
      },
      {
        question: "How are electrical and water risks addressed?",
        answer: "The proposed system uses 24 V DC battery power and is not connected to mains electricity. The plan includes fuses, a lockable isolator, protected enclosures, a registered electrical contractor, and an insulation test before handover. Water is first-flushed, filtered and UV-C treated; pads are cleaned weekly and Legionella testing is planned every three months. These controls still require the specified checks and sign-offs.",
      },
      {
        question: "How will the structure stay stable?",
        answer: "The preliminary design uses six 960 kg precast ballast blocks. The appendix gives calculated safety ratios for wind uplift, tipping, and sliding, but explicitly says a Professional Engineer must confirm the wind zone, design coefficients, bolts, and connections before installation.",
      },
      {
        question: "Does the system record workers?",
        answer: "The site design uses mmWave radar to count presence and rest breaks; it does not use cameras or identify faces. Temperature, humidity, counts, and alerts are planned to be stored in a Malaysian cloud region, with SDP owning site data. Data terms and the cloud region must be agreed before the pilot.",
      },
    ],
  },
  {
    id: "installation",
    title: "Installation",
    faqs: [
      {
        question: "How long does installation take?",
        answer: "The plan targets one working day, with a crew of four and pre-built modules. It includes a toolbox talk, placing the ballast, bolting the frame, fitting the coolers and solar panels, connecting the system, running 12 checks, and handing it over. The schedule is a plan to verify during the pilot.",
      },
      {
        question: "How is a site checked before installation?",
        answer: "The proposed Semak check confirms the ground is firm and level, the roof receives sun, the site is near the work area, and the unit is clear of crane operations, vehicle routes, and fire access. The site team has the final say, and the site safety officer signs off.",
      },
      {
        question: "What safety steps apply during installation?",
        answer: "The appendix calls for a site-approved lifting plan and permit, a fenced work zone and banksman, no one under suspended loads, suitable PPE, and electrical work by a competent person. Panels are lifted by boom lift or crane, and not during gusts above the plan's 7 m/s limit.",
      },
      {
        question: "Can the unit be moved to another site?",
        answer: "Yes. The modular design targets removal in about four hours and installation at the next site in one day. The appendix estimates about 80% of the build cost is movable hardware; pads and filters need replacement.",
      },
    ],
  },
  {
    id: "sources",
    title: "Sources",
    faqs: [
      {
        question: "Where do the figures in this FAQ come from?",
        answer: "They are drawn from the CoolStop appendix's field checks, prototype test, calculations, simulations, cost model, and pilot plan. The appendix's “Where each number comes from” page labels figures by evidence type. Estimates and targets above are described as such rather than presented as proven outcomes.",
      },
    ],
  },
];

const sourceList = [
  "Sime Darby Property Sustainability Report 2025",
  "Ministry of Health heat-illness figures, reported by The Star (3 May 2026)",
  "OSHA (Amendment) Act 2022 and DOSH heat-stress and manual-handling guidelines",
  "NOAA/WMO climate normals for Subang (1991–2020) and TuTiempo station reports (2024–2025)",
  "ASHRAE Standard 55 (SET comfort method) and Stull (2011) wet-bulb calculation",
  "Hassan, Misaran and Siambun (2022), evaporative cooling in hot, humid Sabah",
  "MS 1553:2002, Code of Practice on Wind Loading for Building Structures",
  "Energy Commission solar PV guidance, Electricity Regulations 1994, IEC 60364 and BOWEC Regulations 1986",
  "Personal Data Protection Act 2010 (Malaysia)",
  "CoolStop team's field checks, prototype test, models, cost sheet and pilot plan (appendix, 2026)",
];

export default function FaqPage() {
  return (
    <main className="main-content faq-content">
      <div className="page-heading faq-heading">
        <div>
          <p className="eyebrow">COOLSTOP · HELP & INFORMATION</p>
          <h1>Frequently Asked Questions</h1>
          <p className="heading-description">Straight answers about the problem, the pilot, and what the appendix's evidence does — and does not — show.</p>
        </div>
      </div>
      <nav className="faq-index" aria-label="FAQ sections">
        {faqSections.map((section) => (
          <a key={section.id} href={`#${section.id}`}>{section.title}</a>
        ))}
      </nav>
      <div className="faq-sections">
        {faqSections.map((section) => (
          <section className="faq-section" id={section.id} key={section.id} aria-labelledby={`${section.id}-heading`}>
            <h2 id={`${section.id}-heading`}>{section.title}</h2>
            <div className="faq-list">
              {section.faqs.map((faq) => (
                <details className="faq-item" key={faq.question}>
                  <summary>{faq.question}</summary>
                  <p>{faq.answer}</p>
                  {section.id === "sources" && (
                    <ul className="faq-sources">
                      {sourceList.map((source) => <li key={source}>{source}</li>)}
                    </ul>
                  )}
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
