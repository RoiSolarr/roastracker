export function Pipeline() {
  return (
    <div className="card">
      <h2>How the data gets here</h2>
      <p className="hint">Solid boxes are built in this project. Dashed boxes are the next step with real accounts.</p>

      <div className="flow">
        <div className="step">
          <strong>Whop checkout</strong>
          <span>Passes utm_campaign with each sale</span>
        </div>
        <span className="arrow">&rarr;</span>
        <div className="step">
          <strong>n8n webhook</strong>
          <span>Filters payment and refund events</span>
        </div>
        <span className="arrow">&rarr;</span>
        <div className="step">
          <strong>Tracker API</strong>
          <span>Checks the key, cleans the event, saves it once</span>
        </div>
        <span className="arrow">&rarr;</span>
        <div className="step">
          <strong>Supabase</strong>
          <span>payments and ad_spend tables</span>
        </div>
        <span className="arrow">&rarr;</span>
        <div className="step">
          <strong>This dashboard</strong>
          <span>ROAS, cash ROAS, alerts</span>
        </div>
      </div>

      <div className="flow">
        <div className="step next">
          <strong>Ad platform reports</strong>
          <span>Meta, Google, TikTok daily spend</span>
        </div>
        <span className="arrow">&rarr;</span>
        <div className="step next">
          <strong>n8n daily schedule</strong>
          <span>Pulls spend and posts to /api/ad-spend</span>
        </div>
        <span className="arrow">&rarr;</span>
        <div className="step">
          <strong>Daily ROAS check</strong>
          <span>n8n calls /api/metrics, then posts to Slack when ROAS is low</span>
        </div>
      </div>
    </div>
  );
}
