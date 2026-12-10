import { MapPin, Mail, Code, Heart } from 'lucide-react'
import { Link } from 'react-router-dom'

function Footer() {
  return (
    <footer className="border-t border-civic-border bg-civic-bg pt-14 pb-8 text-civic-text-primary">
      <div className="mx-auto max-w-7xl px-6">
        <div className="grid gap-10 pb-12 md:grid-cols-3">
          {/* Brand */}
          <div>
            <Link to="/" className="inline-flex items-center gap-2">
              <MapPin className="text-civic-emerald" size={24} />
              <span className="text-2xl font-bold tracking-tight">
                Fix<span className="text-civic-emerald">Forward</span>
              </span>
            </Link>

            <p className="mt-4 max-w-sm text-sm leading-relaxed text-civic-text-muted">
              Empowering communities to identify, report, and track local
              infrastructure issues together.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="mb-4 text-base font-bold">Quick Links</h3>

            <div className="grid grid-cols-2 gap-2.5 text-sm text-civic-text-muted">
              <Link to="/" className="transition hover:text-civic-emerald">
                Home
              </Link>
              <Link to="/issues" className="transition hover:text-civic-emerald">
                Explore Issues
              </Link>
              <Link to="/city-pulse" className="transition hover:text-civic-emerald">
                City Pulse
              </Link>
              <Link to="/report" className="transition hover:text-civic-emerald">
                Report Issue
              </Link>
              <Link to="/assistant" className="transition hover:text-civic-emerald">
                Civic Assistant
              </Link>
              <Link to="/#about" className="transition hover:text-civic-emerald">
                How It Works
              </Link>
              <Link to="/dashboard" className="transition hover:text-civic-emerald">
                Citizen Dashboard
              </Link>
              <Link to="/admin" className="transition hover:text-civic-emerald">
                Admin Console
              </Link>
            </div>
          </div>

          {/* Contact */}
          <div>
            <h3 className="mb-4 text-base font-bold">Get In Touch</h3>

            <div className="mb-3 flex items-center gap-3 text-sm text-civic-text-muted">
              <Mail size={18} className="text-civic-emerald" />
              <span>support@fixforward.in</span>
            </div>

            <div className="flex items-center gap-3 text-sm text-civic-text-muted">
              <Code size={18} className="text-civic-emerald" />
              <span>FixForward CivicTech Platform</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-4 border-t border-civic-border pt-7 md:flex-row">
          <p className="text-sm text-civic-text-muted">
            © 2026 FixForward. All rights reserved.
          </p>

          <p className="flex items-center gap-2 text-sm text-civic-text-secondary">
            Built with <Heart size={15} className="text-civic-emerald" /> for better communities.
          </p>
        </div>
      </div>
    </footer>
  )
}

export default Footer
