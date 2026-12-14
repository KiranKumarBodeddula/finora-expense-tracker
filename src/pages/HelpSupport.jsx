
import { useState } from "react";

import {
  Search,
  CircleHelp,
  Mail,
  MessageCircle,
  BookOpen,
  ChevronDown,
  Wallet,
  ShieldCheck
} from "lucide-react";

import "./HelpSupport.css";

const faqs = [
  {
    question: "How do I add a transaction?",
    answer:
      "Open the Transactions page and click Add Transaction. Enter the title, amount, category, type and date, then save your transaction. Your transaction is stored in MongoDB."
  },
  {
    question: "How can I edit or delete a transaction?",
    answer:
      "Go to the Transactions page. Find the transaction you want to change and use its Edit or Delete action. Changes are saved to your account."
  },
  {
    question: "How do I invite someone to a group?",
    answer:
      "Open Groups and choose Copy invite link on a group you own. Send the link to your friend. They must sign in or create an account and accept the invitation before they can view the group."
  },
  {
    question: "How do I create a budget?",
    answer:
      "Open the Budgets page, select Add Budget, choose a category and enter your monthly spending limit. Your budgets are saved in MongoDB."
  },
  {
    question: "Where can I view my spending analytics?",
    answer:
      "Open Analytics from the sidebar to view your income, expenses and spending category charts based on your transactions."
  },
  {
    question: "How do I view my profile?",
    answer:
      "Open Profile & Settings from the sidebar to view your registered name and email address."
  },
  {
    question: "Where is my financial data saved?",
    answer:
      "Your account information, transactions, budgets, goals and group plans are stored in MongoDB. Your authentication token is stored in your browser. Currency, appearance preferences and bill reminders are currently saved in localStorage."
  },
  {
    question: "Can I use Finora on another device?",
    answer:
      "Yes. Log in using your registered account on another device to access your account's saved transactions, budgets, goals and group plans."
  },
  {
    question: "How do I keep my account secure?",
    answer:
      "Use a strong password, keep your login details private and always log out when using a shared computer."
  }
];

function HelpSupport() {
  const [search, setSearch] = useState("");
  const [openFaq, setOpenFaq] = useState(0);

  const filteredFaqs = faqs.filter((faq) =>
    faq.question.toLowerCase().includes(search.toLowerCase()) ||
    faq.answer.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="help-page">

      {/* PAGE HEADING */}
      <div className="help-heading">
        <div>
          <span className="help-eyebrow">SUPPORT CENTRE</span>
          <h1>Help & Support</h1>
          <p>
            Find answers and get help with managing your finances.
          </p>
        </div>
      </div>

      {/* HERO SECTION */}
      <section className="help-hero">
        <div className="help-hero-content">
          <span>FINORA HELP CENTRE</span>
          <h2>How can we help you today?</h2>
          <p>
            Search for answers to common questions about your Finora account.
          </p>

          <div className="help-search">
            <Search size={20} />

            <input
              type="text"
              placeholder="Search your questions..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setOpenFaq(0);
              }}
            />
          </div>
        </div>

        <div className="help-hero-icon">
          <CircleHelp size={100} />
        </div>
      </section>

      {/* SUPPORT OPTIONS */}
      <section className="help-options">

        <div className="help-option-card">
          <div className="help-option-icon purple">
            <BookOpen size={23} />
          </div>

          <h3>Getting Started</h3>
          <p>Learn how to use Finora and manage your money.</p>

          <a href="#faq">Explore guides</a>
        </div>

        <div className="help-option-card">
          <div className="help-option-icon green">
            <Mail size={23} />
          </div>

          <h3>Email Support</h3>
          <p>Have a question? Send us an email.</p>

          <a href="mailto:support@finora.com">
            Contact support
          </a>
        </div>

        <div className="help-option-card">
          <div className="help-option-icon orange">
            <MessageCircle size={23} />
          </div>

          <h3>Common Questions</h3>
          <p>Find quick answers to frequently asked questions.</p>

          <a href="#faq">View FAQs</a>
        </div>

      </section>

      {/* FAQ SECTION */}
      <section className="help-faq-section" id="faq">

        <div className="help-section-heading">
          <div>
            <span className="help-eyebrow">KNOWLEDGE BASE</span>
            <h2>Frequently Asked Questions</h2>
            <p>Quick answers to help you use Finora.</p>
          </div>

          <CircleHelp size={30} />
        </div>

        <div className="help-faq-list">

          {filteredFaqs.length > 0 ? (
            filteredFaqs.map((faq, index) => (
              <div className="help-faq-item" key={faq.question}>

                <button
                  type="button"
                  className="help-faq-question"
                  onClick={() =>
                    setOpenFaq(openFaq === index ? -1 : index)
                  }
                >
                  <span>{faq.question}</span>

                  <ChevronDown
                    size={19}
                    className={openFaq === index ? "rotated" : ""}
                  />
                </button>

                {openFaq === index && (
                  <p className="help-faq-answer">
                    {faq.answer}
                  </p>
                )}

              </div>
            ))
          ) : (
            <div className="help-no-results">
              No matching questions found. Try another search.
            </div>
          )}

        </div>
      </section>

      {/* QUICK TIPS */}
      <section className="help-tips">

        <div className="help-tips-icon">
          <ShieldCheck size={25} />
        </div>

        <div>
          <h3>Keep your finances organised</h3>
          <p>
            Record transactions regularly, review your spending,
            and set realistic monthly budgets.
          </p>
        </div>

      </section>

      {/* CONTACT FOOTER */}
      <div className="help-contact">
        <Wallet size={20} />
        <span>Still need help?</span>

        <a href="mailto:support@finora.com">
          Email our support team
        </a>
      </div>

    </div>
  );
}

export default HelpSupport;
