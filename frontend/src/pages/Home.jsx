import Hero from '../components/landing/Hero'
import Stats from '../components/landing/Stats'
import HowItWorks from '../components/landing/HowItWorks'
import RecentIssues from '../components/landing/RecentIssues'
import CTA from '../components/landing/CTA'

function Home() {
  return (
    <>
      <Hero />
      <Stats />
      <HowItWorks />
      <RecentIssues />
      <CTA />
    </>
  )
}

export default Home
