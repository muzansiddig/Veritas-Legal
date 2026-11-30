from jinja2 import Environment
from app.core import models
from datetime import datetime, UTC
from typing import Optional

_jinja_env = Environment(autoescape=True)

REPORT_TEMPLATE = """
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Veritas Judicial Dossier — {{ case.case_number }}</title>
    <style>
        body { font-family: 'Georgia', 'Times New Roman', serif; line-height: 1.65; color: #0f172a; max-width: 920px; margin: 36px auto; padding: 36px; border: 1px solid #cbd5e1; background: #ffffff; }
        .sans { font-family: 'Inter', 'Segoe UI', sans-serif; }
        .mono { font-family: 'Consolas', 'Courier New', monospace; }
        .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #0f172a; padding-bottom: 18px; margin-bottom: 24px; }
        .brand { font-size: 24px; font-weight: bold; letter-spacing: 0.08em; text-transform: uppercase; color: #0f172a; }
        .subbrand { font-size: 10px; letter-spacing: 0.25em; text-transform: uppercase; color: #475569; margin-top: 4px; }
        .seal { border: 2px solid #059669; color: #059669; padding: 6px 12px; font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.12em; }
        .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; background: #f8fafc; border: 1px solid #e2e8f0; padding: 18px; margin-bottom: 24px; font-size: 13px; }
        .section-title { font-size: 15px; font-weight: bold; margin-top: 28px; margin-bottom: 12px; color: #0f172a; border-left: 4px solid #0f172a; padding-left: 10px; text-transform: uppercase; letter-spacing: 0.06em; }
        table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12px; }
        th, td { border: 1px solid #cbd5e1; padding: 9px 10px; text-align: left; vertical-align: top; }
        th { background-color: #f1f5f9; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #475569; }
        .badge { display: inline-block; padding: 2px 8px; border-radius: 3px; font-size: 10px; font-weight: bold; text-transform: uppercase; }
        .badge-verified { background: #dcfce7; color: #166534; }
        .badge-conflict { background: #fee2e2; color: #991b1b; }
        .badge-amber { background: #fef3c7; color: #92400e; }
        .xai-box { margin-top: 14px; padding: 16px; border: 1px solid #cbd5e1; background: #f8fafc; }
        .decision-box { padding: 16px; border: 1px solid #0f172a; background: #ffffff; white-space: pre-wrap; }
        .footer { margin-top: 44px; padding-top: 16px; border-top: 1px solid #cbd5e1; font-size: 11px; text-align: center; color: #64748b; }
        @media print { body { border: none; margin: 0; padding: 16px; } }
    </style>
</head>
<body>
    <div class="header">
        <div>
            <div class="brand">Veritas Judicial Intelligence</div>
            <div class="subbrand sans">Official Enterprise Case Dossier &amp; XAI Evidence Report</div>
        </div>
        <div class="seal sans">
            {% if audit_status and audit_status.verified %}
                SHA-256 Chain Verified
            {% else %}
                Integrity Audit Attached
            {% endif %}
        </div>
    </div>

    <div class="meta-grid sans">
        <div><strong>Matter Title:</strong> {{ case.title }}</div>
        <div><strong>Docket Number:</strong> <span class="mono">{{ case.case_number }}</span></div>
        <div><strong>Jurisdiction / Court:</strong> {{ case.court }}</div>
        <div><strong>Presiding Officer:</strong> {{ case.judge }}</div>
        <div><strong>Firm Tenant:</strong> {{ case.firm.name if case.firm else 'Veritas Chambers' }}</div>
        <div><strong>Procedural Status:</strong> {{ case.status }} ({{ case.procedural_progress or 0 }}%)</div>
        <div><strong>Parties:</strong> {{ case.parties.plaintiff if case.parties else 'Petitioner' }} v. {{ case.parties.defendant if case.parties else 'Respondent' }}</div>
        <div><strong>Generated (UTC):</strong> <span class="mono">{{ now.strftime('%Y-%m-%d %H:%M:%S UTC') }}</span></div>
    </div>

    <div class="section-title sans">1. Executive Matter Summary</div>
    <p>{{ case.description or 'No executive summary recorded.' }}</p>

    {% if case.decision_draft %}
    <div class="section-title sans">2. Judicial Decision Draft</div>
    <div class="decision-box">{{ case.decision_draft }}</div>
    {% endif %}

    <div class="section-title sans">3. Cryptographic Evidence Chain of Custody</div>
    <table class="sans">
        <thead>
            <tr>
                <th>Exhibit Title</th>
                <th>Type / Source</th>
                <th>SHA-256 Hash</th>
                <th>Previous Chain Link</th>
                <th>Risk Score</th>
                <th>Status</th>
            </tr>
        </thead>
        <tbody>
            {% for item in case.evidence %}
            <tr>
                <td><strong>{{ item.title }}</strong></td>
                <td>{{ item.type }}<br><span style="color:#64748b;font-size:10px;">{{ item.source }}</span></td>
                <td class="mono" style="font-size:10px;">{{ (item.file_hash or '')[:20] }}...</td>
                <td class="mono" style="font-size:10px;">{{ (item.previous_hash or 'GENESIS')[:16] }}</td>
                <td class="mono"><strong>{{ item.risk_score or 0 }}/100</strong></td>
                <td>
                    <span class="badge {% if item.status == 'Verified' %}badge-verified{% elif item.status == 'Conflict Detected' %}badge-conflict{% else %}badge-amber{% endif %}">
                        {{ item.status }}
                    </span>
                </td>
            </tr>
            {% else %}
            <tr><td colspan="6">No exhibits filed in this docket.</td></tr>
            {% endfor %}
        </tbody>
    </table>

    <div class="section-title sans">4. Explainable AI (XAI) Document Intelligence Findings</div>
    {% for report in xai_reports %}
    <div class="xai-box sans">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <strong>{{ report.evidence_title or 'Exhibit Analysis' }}</strong>
            <span class="badge {% if report.risk_grade in ['CRITICAL', 'ELEVATED'] %}badge-conflict{% elif report.risk_grade == 'MODERATE' %}badge-amber{% else %}badge-verified{% endif %}">
                Risk: {{ report.overall_risk_score or 0 }}/100 ({{ report.risk_grade or 'LOW' }})
            </span>
        </div>
        <p style="margin:6px 0;font-size:13px;">{{ report.summary }}</p>

        {% if report.clauses %}
        <div style="margin-top:10px;">
            <strong style="font-size:11px;text-transform:uppercase;color:#475569;">Extracted Legal Clauses ({{ report.clauses|length }}):</strong>
            <ul style="margin:6px 0;padding-left:18px;font-size:12px;">
                {% for cl in report.clauses[:6] %}
                <li><strong>{{ cl.title }}</strong> [{{ cl.section_ref }} — {{ cl.risk_level }}]: {{ cl.excerpt[:180] }}</li>
                {% endfor %}
            </ul>
        </div>
        {% endif %}

        {% if report.ambiguities %}
        <div style="margin-top:10px;">
            <strong style="font-size:11px;text-transform:uppercase;color:#92400e;">Ambiguity Findings ({{ report.ambiguities|length }}):</strong>
            <ul style="margin:6px 0;padding-left:18px;font-size:12px;">
                {% for amb in report.ambiguities[:5] %}
                <li><strong>"{{ amb.phrase }}"</strong> [{{ amb.severity }}] — {{ amb.reason }} <em>Redline: {{ amb.suggested_redline }}</em></li>
                {% endfor %}
            </ul>
        </div>
        {% endif %}

        {% if report.risk_flags %}
        <div style="margin-top:10px;">
            <strong style="font-size:11px;text-transform:uppercase;color:#991b1b;">Contradictions &amp; Risk Flags ({{ report.risk_flags|length }}):</strong>
            <ul style="margin:6px 0;padding-left:18px;font-size:12px;color:#991b1b;">
                {% for flag in report.risk_flags %}
                <li><strong>[{{ flag.severity }} — {{ flag.type }}]</strong> {{ flag.message }}</li>
                {% endfor %}
            </ul>
        </div>
        {% endif %}

        {% if report.financial_insights %}
        <div style="margin-top:10px;">
            <strong style="font-size:11px;text-transform:uppercase;color:#0f172a;">Financial Exposure Insights:</strong>
            <ul style="margin:6px 0;padding-left:18px;font-size:12px;">
                {% for fin in report.financial_insights[:4] %}
                <li><strong>{{ fin.category }} ({{ fin.amount_text }})</strong> — {{ fin.risk_note }}</li>
                {% endfor %}
            </ul>
        </div>
        {% endif %}

        {% if report.reasoning_path %}
        <div style="margin-top:10px;">
            <strong style="font-size:11px;text-transform:uppercase;color:#475569;">XAI Reasoning Trace:</strong>
            <ol style="margin:6px 0;padding-left:18px;font-size:11px;color:#334155;">
                {% for step in report.reasoning_path %}
                <li><strong>{{ step.step }}</strong> ({{ step.status }}): {{ step.details }}</li>
                {% endfor %}
            </ol>
        </div>
        {% endif %}
    </div>
    {% else %}
    <p class="sans">No AI analysis findings recorded for this dossier yet.</p>
    {% endfor %}

    <div class="footer sans">
        Cryptographically generated by Veritas Legal Intelligence Enterprise v2.<br>
        Dossier Integrity ID: <span class="mono">{{ case.id[:8] }}-{{ now.timestamp()|int }}</span>
        {% if audit_status %} • Ledger Head Hash: <span class="mono">{{ audit_status.head_hash[:24] }}...</span>{% endif %}
    </div>
</body>
</html>
"""

INVOICE_TEMPLATE = """
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Veritas Legal Statement — {{ invoice.invoice_number }}</title>
    <style>
        body { font-family: 'Segoe UI', sans-serif; color: #0f172a; max-width: 760px; margin: 36px auto; padding: 36px; border: 1px solid #cbd5e1; }
        .top { display: flex; justify-content: space-between; border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 24px; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { border: 1px solid #e2e8f0; padding: 10px; text-align: left; }
        th { background: #f8fafc; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; }
        .total { text-align: right; font-size: 20px; font-weight: bold; margin-top: 20px; }
    </style>
</head>
<body>
    <div class="top">
        <div>
            <h1 style="margin:0;font-family:Georgia,serif;">VERITAS LEGAL LEDGER</h1>
            <div style="font-size:11px;letter-spacing:0.15em;color:#64748b;">OFFICIAL INSTITUTIONAL DISBURSEMENT STATEMENT</div>
        </div>
        <div style="text-align:right;font-family:monospace;">
            <strong>{{ invoice.invoice_number or invoice.id[:8] }}</strong><br>
            Status: {{ invoice.status }}<br>
            Due: {{ invoice.due_date.strftime('%Y-%m-%d') if invoice.due_date else 'N/A' }}
        </div>
    </div>
    <p><strong>Client / Target Entity:</strong> {{ invoice.client_name or 'Institutional Client' }}</p>
    <p><strong>Verified Billable Hours:</strong> {{ invoice.billable_hours or 0 }} HRS</p>
    <table>
        <thead><tr><th>Line Item Description</th><th style="text-align:right;">Amount (USD)</th></tr></thead>
        <tbody>
            {% for item in invoice.items %}
            <tr><td>{{ item.description }}</td><td style="text-align:right;font-family:monospace;">${{ '%.2f'|format(item.amount / 100.0) }}</td></tr>
            {% else %}
            <tr><td>Legal Representation &amp; Judicial Disbursements</td><td style="text-align:right;font-family:monospace;">${{ '%.2f'|format(invoice.total_amount / 100.0) }}</td></tr>
            {% endfor %}
        </tbody>
    </table>
    <div class="total">Total Due: ${{ '{:,.2f}'.format(invoice.total_amount / 100.0) }} USD</div>
</body>
</html>
"""


def generate_case_report(case: models.Case, audit_status: Optional[dict] = None) -> str:
    template = _jinja_env.from_string(REPORT_TEMPLATE)
    metadata = case.metadata_fields or {}
    xai_reports = metadata.get("xai_reports", [])
    return template.render(
        case=case,
        xai_reports=xai_reports,
        audit_status=audit_status,
        now=datetime.now(UTC),
    )


def generate_invoice_report(invoice: models.Invoice) -> str:
    template = _jinja_env.from_string(INVOICE_TEMPLATE)
    return template.render(invoice=invoice)
