// SOQL reference content: clauses, items, restrictions and the conflicts between them. Data only, no DOM.
// Add an item by editing this file. verified: false shows a dagger (not confirmed in the docs) and never blocks anything.
// Every id is unique; every id used in groups, restrictions and conflicts must exist (tests/sfdx.test.mjs checks this).
// "context:apex", "context:rest-soap" and "context:bulk" in a conflict's `when` mean the context filter.
// Sources opened 2026-12-06 to 2026-12-09 (see the step 1 report); API versions are in the popup text where a page states one.

export const CONTEXTS = [
  { id: "any", label: "Any" },
  { id: "apex", label: "Apex" },
  { id: "rest-soap", label: "REST/SOAP" },
  { id: "bulk", label: "Bulk" },
];

export const clauses = [
  {
    "id": "select",
    "name": "SELECT",
    "required": true,
    "groups": [
      {
        "id": "g-select-fields",
        "title": "Fields",
        "collapsed": false,
        "itemIds": [
          "select-field",
          "select-parent-field",
          "select-alias",
          "select-subquery"
        ]
      },
      {
        "id": "g-select-fields-fn",
        "title": "FIELDS()",
        "collapsed": false,
        "itemIds": [
          "select-fields-all",
          "select-fields-custom",
          "select-fields-standard"
        ]
      },
      {
        "id": "g-select-agg",
        "title": "Aggregates",
        "collapsed": false,
        "itemIds": [
          "select-count-all",
          "select-count-field",
          "select-count-distinct",
          "select-sum",
          "select-avg",
          "select-min",
          "select-max",
          "select-grouping"
        ]
      },
      {
        "id": "g-select-fn",
        "title": "Functions",
        "collapsed": false,
        "itemIds": [
          "select-tolabel",
          "select-format",
          "select-convertcurrency",
          "select-distance-geolocation",
          "select-date-functions"
        ]
      },
      {
        "id": "g-select-typeof",
        "title": "TYPEOF",
        "collapsed": false,
        "itemIds": [
          "select-typeof"
        ]
      }
    ]
  },
  {
    "id": "from",
    "name": "FROM",
    "required": true,
    "groups": [
      {
        "id": "g-from",
        "title": "Object",
        "collapsed": false,
        "itemIds": [
          "from-object",
          "from-alias",
          "from-relationship-alias"
        ]
      }
    ]
  },
  {
    "id": "using-scope",
    "name": "USING SCOPE",
    "required": false,
    "groups": [
      {
        "id": "g-scope",
        "title": "Scope",
        "collapsed": false,
        "itemIds": [
          "scope-everything",
          "scope-mine",
          "scope-team",
          "scope-delegated",
          "scope-mine-and-my-groups",
          "scope-my-team-territory",
          "scope-my-territory",
          "scope-scopingrule"
        ]
      }
    ]
  },
  {
    "id": "where",
    "name": "WHERE",
    "required": false,
    "groups": [
      {
        "id": "g-where-fields",
        "title": "Left side",
        "collapsed": false,
        "itemIds": [
          "where-field",
          "where-parent-field",
          "where-type-qualifier",
          "where-tolabel",
          "where-date-function",
          "where-distance",
          "where-formula"
        ]
      },
      {
        "id": "g-where-ops",
        "title": "Operators",
        "collapsed": false,
        "itemIds": [
          "where-op-eq",
          "where-op-neq",
          "where-op-lt",
          "where-op-lte",
          "where-op-gt",
          "where-op-gte",
          "where-op-like",
          "where-op-in",
          "where-op-not-in",
          "where-op-includes",
          "where-op-excludes"
        ]
      },
      {
        "id": "g-where-logic",
        "title": "Combine",
        "collapsed": false,
        "itemIds": [
          "where-logic-and",
          "where-logic-or",
          "where-logic-not",
          "where-logic-parens"
        ]
      },
      {
        "id": "g-where-values",
        "title": "Values",
        "collapsed": false,
        "itemIds": [
          "where-val-string",
          "where-val-number",
          "where-val-boolean",
          "where-val-null",
          "where-val-currency",
          "where-val-list",
          "where-val-subquery",
          "where-val-bind"
        ]
      },
      {
        "id": "g-where-text",
        "title": "Strings, picklists, time zones",
        "collapsed": true,
        "itemIds": [
          "where-long-escapes",
          "where-long-like-escapes",
          "where-long-wildcards",
          "where-long-multiselect",
          "where-long-date-formats",
          "where-long-converttimezone"
        ]
      },
      {
        "id": "g-where-date-literals",
        "title": "Date literals",
        "collapsed": true,
        "itemIds": [
          "dl-yesterday",
          "dl-today",
          "dl-tomorrow",
          "dl-last-90-days",
          "dl-next-90-days",
          "dl-last-week",
          "dl-last-month",
          "dl-last-quarter",
          "dl-last-year",
          "dl-last-fiscal-quarter",
          "dl-last-fiscal-year",
          "dl-this-week",
          "dl-this-month",
          "dl-this-quarter",
          "dl-this-year",
          "dl-this-fiscal-quarter",
          "dl-this-fiscal-year",
          "dl-next-week",
          "dl-next-month",
          "dl-next-quarter",
          "dl-next-year",
          "dl-next-fiscal-quarter",
          "dl-next-fiscal-year",
          "dl-last-n-days-n",
          "dl-last-n-weeks-n",
          "dl-last-n-months-n",
          "dl-last-n-quarters-n",
          "dl-last-n-years-n",
          "dl-last-n-fiscal-quarters-n",
          "dl-last-n-fiscal-years-n",
          "dl-next-n-days-n",
          "dl-next-n-weeks-n",
          "dl-next-n-months-n",
          "dl-next-n-quarters-n",
          "dl-next-n-years-n",
          "dl-next-n-fiscal-quarters-n",
          "dl-next-n-fiscal-years-n",
          "dl-n-days-ago-n",
          "dl-n-weeks-ago-n",
          "dl-n-months-ago-n",
          "dl-n-quarters-ago-n",
          "dl-n-years-ago-n",
          "dl-n-fiscal-quarters-ago-n",
          "dl-n-fiscal-years-ago-n"
        ],
        "info": {
          "summary": "A relative date or range you can compare a date or dateTime field to. LAST_90_DAYS and LAST_N_DAYS:n include today; the other units do not.",
          "example": "WHERE CloseDate > NEXT_N_WEEKS:4",
          "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-dateformats.html",
          "verified": true
        }
      },
      {
        "id": "g-where-date-functions",
        "title": "Date functions",
        "collapsed": true,
        "itemIds": [
          "df-calendar-month",
          "df-calendar-quarter",
          "df-calendar-year",
          "df-day-in-month",
          "df-day-in-week",
          "df-day-in-year",
          "df-day-only",
          "df-fiscal-month",
          "df-fiscal-quarter",
          "df-fiscal-year",
          "df-hour-in-day",
          "df-week-in-month",
          "df-week-in-year"
        ],
        "info": {
          "summary": "Extracts a part of a date or dateTime field, so you can filter or group on it.",
          "example": "WHERE DAY_IN_WEEK(CreatedDate) = 1",
          "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-date-functions.html",
          "verified": true
        }
      }
    ]
  },
  {
    "id": "with",
    "name": "WITH",
    "required": false,
    "groups": [
      {
        "id": "g-with-modes",
        "title": "Access mode",
        "collapsed": false,
        "itemIds": [
          "with-user-mode",
          "with-system-mode",
          "with-security-enforced"
        ]
      },
      {
        "id": "g-with-dc",
        "title": "DATA CATEGORY",
        "collapsed": false,
        "itemIds": [
          "with-data-category",
          "with-dc-at",
          "with-dc-above",
          "with-dc-below",
          "with-dc-above-or-below",
          "with-dc-and"
        ]
      },
      {
        "id": "g-with-other",
        "title": "Other",
        "collapsed": false,
        "itemIds": [
          "with-userid",
          "with-record-visibility-context"
        ]
      }
    ]
  },
  {
    "id": "group-by",
    "name": "GROUP BY",
    "required": false,
    "groups": [
      {
        "id": "g-groupby",
        "title": "Grouping",
        "collapsed": false,
        "itemIds": [
          "groupby-field",
          "groupby-rollup",
          "groupby-cube",
          "groupby-having",
          "groupby-grouping-fn"
        ]
      }
    ]
  },
  {
    "id": "order-by",
    "name": "ORDER BY",
    "required": false,
    "groups": [
      {
        "id": "g-orderby",
        "title": "Sort",
        "collapsed": false,
        "itemIds": [
          "orderby-field",
          "orderby-parent-field",
          "orderby-aggregate",
          "orderby-grouping",
          "orderby-distance",
          "orderby-asc-desc",
          "orderby-nulls"
        ]
      }
    ]
  },
  {
    "id": "limit-offset",
    "name": "LIMIT, OFFSET",
    "required": false,
    "groups": [
      {
        "id": "g-limit",
        "title": "Paging",
        "collapsed": false,
        "itemIds": [
          "limit-n",
          "offset-n"
        ]
      }
    ]
  },
  {
    "id": "ending",
    "name": "Ending clauses",
    "required": false,
    "groups": [
      {
        "id": "g-ending",
        "title": "In this order",
        "collapsed": false,
        "itemIds": [
          "end-for-view",
          "end-for-reference",
          "end-update-tracking",
          "end-update-viewstat",
          "end-set-options",
          "end-for-update"
        ]
      }
    ]
  }
];

export const items = [
  {
    "id": "select-field",
    "label": "field",
    "summary": "Lists one or more comma-separated fields to return.",
    "example": "SELECT Id, Name FROM Account",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-fields.html",
    "verified": true
  },
  {
    "id": "select-parent-field",
    "label": "parent field",
    "summary": "Dot path through a lookup/master-detail to read a parent's field.",
    "example": "SELECT Id, Name, Account.Name FROM Contact",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-relationships-query-using.html",
    "verified": true
  },
  {
    "id": "select-alias",
    "label": "alias",
    "summary": "A name after a field or function in the select list. It is required when the same field is selected more than once with FORMAT or toLabel.",
    "example": "SELECT Id, LastModifiedDate, FORMAT(LastModifiedDate) formattedDate FROM Account",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-format.html",
    "verified": true
  },
  {
    "id": "select-subquery",
    "label": "child subquery (SELECT ... FROM ChildRelationship [WHERE] [ORDER BY] [LIMIT])",
    "summary": "A child subquery in the select list. WHERE inside it is confirmed; ORDER BY and LIMIT inside it are not stated on the pages opened.",
    "example": "SELECT Name, (SELECT LastName FROM Contacts WHERE Email != null) FROM Account",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-relationships-query-using.html",
    "verified": false
  },
  {
    "id": "select-fields-all",
    "label": "FIELDS(ALL)",
    "summary": "Selects all fields the user can access; unbounded, so needs row limits in REST/SOAP/CLI and is unsupported in Apex and Bulk API 2.0.",
    "example": "SELECT FIELDS(ALL) FROM Account LIMIT 200",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-fields.html",
    "verified": true
  },
  {
    "id": "select-fields-custom",
    "label": "FIELDS(CUSTOM)",
    "summary": "Selects all custom fields; unbounded like ALL; errors if the object has no custom fields and nothing else is selected.",
    "example": "SELECT Name, Id, FIELDS(CUSTOM) FROM Account LIMIT 200",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-fields.html",
    "verified": true
  },
  {
    "id": "select-fields-standard",
    "label": "FIELDS(STANDARD)",
    "summary": "Selects all standard fields; bounded, so allowed everywhere including Apex and Bulk API 2.0 without a row limit.",
    "example": "SELECT FIELDS(STANDARD) FROM Account",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-fields.html",
    "verified": true
  },
  {
    "id": "select-count-all",
    "label": "COUNT()",
    "summary": "Returns the number of rows matching the query.",
    "example": "SELECT COUNT() FROM Account WHERE Name LIKE 'a%'",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-agg-functions.html",
    "verified": true
  },
  {
    "id": "select-count-field",
    "label": "COUNT(field)",
    "summary": "Counts rows where the field is not null (COUNT(Id) behaves like COUNT(*)).",
    "example": "SELECT COUNT(Id) FROM Account WHERE Name LIKE 'a%'",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-agg-functions.html",
    "verified": true
  },
  {
    "id": "select-count-distinct",
    "label": "COUNT_DISTINCT",
    "summary": "Counts distinct non-null values of a field.",
    "example": "SELECT COUNT_DISTINCT(Company) FROM Lead",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-agg-functions.html",
    "verified": true
  },
  {
    "id": "select-sum",
    "label": "SUM",
    "summary": "Total of a numeric field.",
    "example": "SELECT SUM(Amount) FROM Opportunity WHERE IsClosed = false AND Probability > 60",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-agg-functions.html",
    "verified": true
  },
  {
    "id": "select-avg",
    "label": "AVG",
    "summary": "Average of a numeric field.",
    "example": "SELECT CampaignId, AVG(Amount) FROM Opportunity GROUP BY CampaignId",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-agg-functions.html",
    "verified": true
  },
  {
    "id": "select-min",
    "label": "MIN",
    "summary": "Minimum of a field; picklists use picklist sort order.",
    "example": "SELECT MIN(CreatedDate), FirstName, LastName FROM Contact GROUP BY FirstName, LastName",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-agg-functions.html",
    "verified": true
  },
  {
    "id": "select-max",
    "label": "MAX",
    "summary": "Maximum of a field.",
    "example": "SELECT Name, MAX(BudgetedCost) FROM Campaign GROUP BY Name",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-agg-functions.html",
    "verified": true
  },
  {
    "id": "select-grouping",
    "label": "GROUPING",
    "summary": "Returns 1 for a subtotal row of that field and 0 otherwise; used with GROUP BY ROLLUP or CUBE; allowed in SELECT, HAVING, ORDER BY.",
    "example": "SELECT LeadSource, Rating, GROUPING(LeadSource) grpLS, GROUPING(Rating) grpRating, COUNT(Name) cnt FROM Lead GROUP BY ROLLUP(LeadSource, Rating)",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-grouping.html",
    "verified": true
  },
  {
    "id": "select-tolabel",
    "label": "toLabel",
    "summary": "Returns picklist/record-type values translated to the user's language.",
    "example": "SELECT Company, Status, toLabel(Status) translatedStatus FROM Lead",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-tolabel.html",
    "verified": true
  },
  {
    "id": "select-format",
    "label": "FORMAT",
    "summary": "Applies locale formatting to number, date, time and currency fields.",
    "example": "SELECT FORMAT(Amount) FROM Opportunity",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-format.html",
    "verified": true
  },
  {
    "id": "select-convertcurrency",
    "label": "convertCurrency",
    "summary": "Converts a currency field into the user's currency; multi-currency orgs only.",
    "example": "SELECT Id, convertCurrency(AnnualRevenue) FROM Account",
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_querying_currency_fields.htm",
    "verified": true
  },
  {
    "id": "select-distance-geolocation",
    "label": "DISTANCE with GEOLOCATION",
    "summary": "DISTANCE(loc1, loc2, 'mi'|'km') returns distance; GEOLOCATION(lat, lon) builds a point and must be used with DISTANCE.",
    "example": "SELECT Name, DISTANCE(Location__c, GEOLOCATION(37.775,-122.418), 'mi') FROM Warehouse__c",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-geolocate.html",
    "verified": true
  },
  {
    "id": "select-date-functions",
    "label": "date functions",
    "summary": "Return calendar/fiscal parts of a date or dateTime; in SELECT they must also be in GROUP BY.",
    "example": "SELECT CALENDAR_YEAR(CreatedDate), SUM(Amount) FROM Opportunity GROUP BY CALENDAR_YEAR(CreatedDate)",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-date-functions.html",
    "verified": true
  },
  {
    "id": "select-typeof",
    "label": "TYPEOF ... WHEN ... THEN ... ELSE ... END",
    "summary": "Returns different fields depending on the object type a polymorphic relationship field points to.",
    "example": "SELECT TYPEOF Who WHEN Contact THEN Email, Title WHEN Lead THEN Company, Status ELSE Name END FROM Task",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-typeof.html",
    "verified": true
  },
  {
    "id": "from-object",
    "label": "object",
    "summary": "The sObject to query.",
    "example": "FROM Account",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select.html",
    "verified": true
  },
  {
    "id": "from-alias",
    "label": "alias",
    "summary": "Gives the object a short name usable elsewhere in the query.",
    "example": "SELECT c.Name FROM Contact c",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-alias.html",
    "verified": true
  },
  {
    "id": "from-relationship-alias",
    "label": "relationship-path alias",
    "summary": "Aliases a relationship path from an aliased object, then used in WHERE.",
    "example": "SELECT c.Name FROM Contact c, c.Account a WHERE a.name = 'MyriadPubs'",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-alias.html",
    "verified": false
  },
  {
    "id": "scope-everything",
    "label": "everything",
    "summary": "All records.",
    "example": "SELECT Id FROM Account USING SCOPE everything",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-using-scope.html",
    "verified": true
  },
  {
    "id": "scope-mine",
    "label": "mine",
    "summary": "Records owned by the running user.",
    "example": "USING SCOPE mine",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-using-scope.html",
    "verified": true
  },
  {
    "id": "scope-team",
    "label": "team",
    "summary": "Records assigned to a team, e.g. the Account team.",
    "example": "USING SCOPE team",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-using-scope.html",
    "verified": true
  },
  {
    "id": "scope-delegated",
    "label": "delegated",
    "summary": "Records delegated to another user for action.",
    "example": "SELECT Id FROM Task USING SCOPE delegated",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-using-scope.html",
    "verified": true
  },
  {
    "id": "scope-mine-and-my-groups",
    "label": "mine_and_my_groups",
    "summary": "Records assigned to the user and the user's queues; ProcessInstanceWorkItem only.",
    "example": "USING SCOPE mine_and_my_groups",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-using-scope.html",
    "verified": true
  },
  {
    "id": "scope-my-team-territory",
    "label": "my_team_territory",
    "summary": "Records in the territory of the user's team; requires territory management.",
    "example": "USING SCOPE my_team_territory",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-using-scope.html",
    "verified": true
  },
  {
    "id": "scope-my-territory",
    "label": "my_territory",
    "summary": "Records in the running user's territory; requires territory management.",
    "example": "USING SCOPE my_territory",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-using-scope.html",
    "verified": true
  },
  {
    "id": "scope-scopingrule",
    "label": "scopingRule",
    "summary": "Records per the object's active scoping rule; requires an admin to have activated at least one on the object.",
    "example": "USING SCOPE scopingRule",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-using-scope.html",
    "verified": true
  },
  {
    "id": "where-field",
    "label": "field",
    "summary": "Filter on a field of the queried object; need read access; not long text area, encrypted or base64; name unquoted.",
    "example": "WHERE Name LIKE 'A%'",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-conditionexpression.html",
    "verified": true
  },
  {
    "id": "where-parent-field",
    "label": "parent field",
    "summary": "Filter through a relationship path to a parent field.",
    "example": "WHERE Account.Name = 'Quarry'",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-logicaloperators.html",
    "verified": true
  },
  {
    "id": "where-type-qualifier",
    "label": "Type qualifier",
    "summary": "Filter a polymorphic relationship by the object type it points to.",
    "example": "WHERE What.Type IN ('Account', 'Opportunity')",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-filtering-polymorphic-relationships.html",
    "verified": true
  },
  {
    "id": "where-tolabel",
    "label": "toLabel",
    "summary": "toLabel() works in WHERE on picklists and compares in the user's language. Not allowed in WHERE for division or currency ISO code picklists.",
    "example": "WHERE toLabel(Status) = 'le Draft'",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-tolabel.html",
    "verified": true
  },
  {
    "id": "where-date-function",
    "label": "date function",
    "summary": "Wrap a date/dateTime field in a date function, usable in WHERE without GROUP BY.",
    "example": "WHERE CALENDAR_YEAR(CreatedDate) = 2011",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-date-functions.html",
    "verified": true
  },
  {
    "id": "where-distance",
    "label": "DISTANCE",
    "summary": "Compare distance between a geolocation field and a point, only with < or >.",
    "example": "WHERE DISTANCE(Location__c, GEOLOCATION(37.775,-122.418), 'mi') < 20",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-geolocate.html",
    "verified": true
  },
  {
    "id": "where-formula",
    "label": "FORMULA (beta)",
    "summary": "Compare arithmetic (+ or - on two fields) to a literal; beta.",
    "example": "WHERE FORMULA('Amount - ExpectedRevenue') > 100",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-formula.html",
    "verified": true
  },
  {
    "id": "where-op-eq",
    "label": "=",
    "summary": "True when field equals value.",
    "example": "WHERE Name = 'Acme'",
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_comparisonoperators.htm",
    "verified": true
  },
  {
    "id": "where-op-neq",
    "label": "!=",
    "summary": "True when field differs from value.",
    "example": "WHERE Name != 'Acme'",
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_comparisonoperators.htm",
    "verified": true
  },
  {
    "id": "where-op-lt",
    "label": "<",
    "summary": "Less than.",
    "example": "WHERE Amount < 100",
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_comparisonoperators.htm",
    "verified": true
  },
  {
    "id": "where-op-lte",
    "label": "<=",
    "summary": "Less than or equal.",
    "example": "WHERE Amount <= 100",
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_comparisonoperators.htm",
    "verified": true
  },
  {
    "id": "where-op-gt",
    "label": ">",
    "summary": "Greater than.",
    "example": "WHERE Amount > 100",
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_comparisonoperators.htm",
    "verified": true
  },
  {
    "id": "where-op-gte",
    "label": ">=",
    "summary": "Greater than or equal.",
    "example": "WHERE Amount >= 100",
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_comparisonoperators.htm",
    "verified": true
  },
  {
    "id": "where-op-like",
    "label": "LIKE",
    "summary": "Partial text match on string fields; pattern in single quotes; % any run, _ one char.",
    "example": "WHERE LastName LIKE 'appl%'",
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_comparisonoperators.htm",
    "verified": true
  },
  {
    "id": "where-op-in",
    "label": "IN",
    "summary": "True when value matches any in a list; also used for semi-joins.",
    "example": "WHERE BillingState IN ('California', 'New York')",
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_comparisonoperators.htm",
    "verified": true
  },
  {
    "id": "where-op-not-in",
    "label": "NOT IN",
    "summary": "True when value matches none in list; also anti-joins. Distinct from logical NOT.",
    "example": "WHERE BillingState NOT IN ('California', 'New York')",
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_comparisonoperators.htm",
    "verified": true
  },
  {
    "id": "where-op-includes",
    "label": "INCLUDES",
    "summary": "Multi-select picklist contains the given value(s).",
    "example": "WHERE MSP1__c INCLUDES ('AAA;BBB','CCC')",
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_querying_multiselect_picklists.htm",
    "verified": true
  },
  {
    "id": "where-op-excludes",
    "label": "EXCLUDES",
    "summary": "Multi-select picklist does not contain the given value.",
    "example": "WHERE MSP1__c EXCLUDES ('AAA')",
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_querying_multiselect_picklists.htm",
    "verified": true
  },
  {
    "id": "where-logic-and",
    "label": "AND",
    "summary": "True only if both expressions are true.",
    "example": "WHERE A__c = 1 AND B__c = 2",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-logicaloperators.html",
    "verified": true
  },
  {
    "id": "where-logic-or",
    "label": "OR",
    "summary": "True if either is true.",
    "example": "WHERE LastName = 'Young' OR Account.Name = 'Quarry'",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-logicaloperators.html",
    "verified": true
  },
  {
    "id": "where-logic-not",
    "label": "NOT",
    "summary": "True if the expression is false.",
    "example": "WHERE AnnualRevenue > 0 AND (NOT Type = 'Prospect')",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-logicaloperators.html",
    "verified": true
  },
  {
    "id": "where-logic-parens",
    "label": "( )",
    "summary": "Parentheses set evaluation order; required when mixing operators.",
    "example": "WHERE (LastName = 'Young' OR LastName = 'Smith') AND AnnualRevenue > 0",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-logicaloperators.html",
    "verified": true
  },
  {
    "id": "where-val-string",
    "label": "string",
    "summary": "Single-quoted literal; double quotes error.",
    "example": "WHERE Name = 'Acme'",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-conditionexpression.html",
    "verified": true
  },
  {
    "id": "where-val-number",
    "label": "number",
    "summary": "Unquoted numeric literal.",
    "example": "WHERE Amount > 100",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-conditionexpression.html",
    "verified": true
  },
  {
    "id": "where-val-boolean",
    "label": "boolean",
    "summary": "TRUE or FALSE.",
    "example": "WHERE IsClosed = TRUE",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-conditionexpression.html",
    "verified": true
  },
  {
    "id": "where-val-null",
    "label": "null",
    "summary": "Use the null keyword; = null / != null.",
    "example": "WHERE ActivityDate != null",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-null.html",
    "verified": true
  },
  {
    "id": "where-val-currency",
    "label": "currency code (USD5000)",
    "summary": "Currency literal: ISO code immediately followed by amount; ISO code must be enabled/active; without ISO code raw number compared; cannot mix ISO and non-ISO values in IN.",
    "example": "WHERE Amount>USD5000",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-sosl-querying-currency-fields.html",
    "verified": true
  },
  {
    "id": "where-val-list",
    "label": "list",
    "summary": "Parenthesised, comma-separated list for IN / NOT IN; strings single-quoted.",
    "example": "WHERE BillingState IN ('California', 'New York')",
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_comparisonoperators.htm",
    "verified": true
  },
  {
    "id": "where-val-subquery",
    "label": "subquery",
    "summary": "A subquery inside IN/NOT IN (semi-join / anti-join).",
    "example": "WHERE Id IN (SELECT AccountId FROM Opportunity WHERE StageName = 'Closed Lost')",
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_comparisonoperators.htm",
    "verified": true
  },
  {
    "id": "where-val-bind",
    "label": ":variable",
    "summary": "Apex colon-prefixed variable or expression used as a filter value.",
    "example": "WHERE Id = :acctId",
    "url": "https://developer.salesforce.com/docs/platform/apex-dev/references/apex-dev/langcon-apex-soql-variables.html",
    "verified": true
  },
  {
    "id": "where-long-escapes",
    "label": "escape sequences",
    "summary": "Backslash escapes in quoted strings: \\n \\r \\t \\b \\f \\\" \\' \\\\ \\uXXXX (plus LIKE-only \\_ \\%); other backslash use errors.",
    "example": "WHERE Name = 'O\\'Brien'",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-quotedstringescapes.html",
    "verified": true
  },
  {
    "id": "where-long-like-escapes",
    "label": "LIKE escapes \\_ \\%",
    "summary": "Match a literal underscore or percent in LIKE.",
    "example": "WHERE Name LIKE 'Ter\\%%'",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-quotedstringescapes.html",
    "verified": true
  },
  {
    "id": "where-long-wildcards",
    "label": "wildcards % _",
    "summary": "% = zero or more chars, _ = exactly one.",
    "example": "WHERE Name LIKE 'A_c%'",
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_comparisonoperators.htm",
    "verified": true
  },
  {
    "id": "where-long-multiselect",
    "label": "multi-select ; and ,",
    "summary": "; joins values that must all be selected (AND); , separates alternatives in an includes list (OR).",
    "example": "WHERE MSP1__c INCLUDES ('AAA;BBB','CCC')",
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_querying_multiselect_picklists.htm",
    "verified": false
  },
  {
    "id": "where-long-date-formats",
    "label": "date and dateTime formats",
    "summary": "date YYYY-MM-DD; dateTime YYYY-MM-DDThh:mm:ss+hh:mm, -hh:mm or Z; stored in UTC.",
    "example": "WHERE CreatedDate > 2011-04-26T10:00:00-08:00",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-dateformats.html",
    "verified": true
  },
  {
    "id": "where-long-converttimezone",
    "label": "convertTimezone",
    "summary": "Converts a dateTime from UTC to the user's time zone; only inside a date function.",
    "example": "WHERE HOUR_IN_DAY(convertTimezone(CreatedDate)) > 18",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-convert-time-zone.html",
    "verified": true
  },
  {
    "id": "with-user-mode",
    "label": "USER_MODE",
    "summary": "Runs the query with the running user's field-level security, object permissions and sharing rules enforced; Salesforce recommends it over SECURITY_ENFORCED.",
    "example": "SELECT Id FROM Account WITH USER_MODE",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-with.html",
    "verified": true
  },
  {
    "id": "with-system-mode",
    "label": "SYSTEM_MODE",
    "summary": "Runs the query in system mode, ignoring the user's object and field permissions. Apex only.",
    "example": "SELECT Id FROM Account WITH SYSTEM_MODE",
    "url": "https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_classes_enforce_usermode.htm",
    "verified": false
  },
  {
    "id": "with-security-enforced",
    "label": "SECURITY_ENFORCED",
    "summary": "Makes an Apex query fail if the user lacks field or object read access; not allowed in Apex SOQL SELECT from API 67.0.",
    "example": "SELECT Id, Name FROM Account WITH SECURITY_ENFORCED",
    "url": "https://developer.salesforce.com/docs/platform/apex-ref/references/apex-ref/versioned-behavior-changes.html",
    "verified": true
  },
  {
    "id": "with-data-category",
    "label": "DATA CATEGORY",
    "summary": "Filters Knowledge articles or Questions by data category using one or more category selections joined with AND.",
    "example": "SELECT Title FROM KnowledgeArticleVersion WHERE PublishStatus='online' WITH DATA CATEGORY Geography__c ABOVE usa__c",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-with-datacategory.html",
    "verified": true
  },
  {
    "id": "with-dc-at",
    "label": "AT",
    "summary": "Selects exactly the specified data category.",
    "example": "WITH DATA CATEGORY Geography__c AT asia__c",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-with-datacategory-catselection.html",
    "verified": true
  },
  {
    "id": "with-dc-above",
    "label": "ABOVE",
    "summary": "Selects the category and all its parent categories.",
    "example": "WITH DATA CATEGORY Geography__c ABOVE usa__c",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-with-datacategory-catselection.html",
    "verified": true
  },
  {
    "id": "with-dc-below",
    "label": "BELOW",
    "summary": "Selects the category and all its subcategories.",
    "example": "WITH DATA CATEGORY Geography__c BELOW northAmerica__c",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-with-datacategory-catselection.html",
    "verified": true
  },
  {
    "id": "with-dc-above-or-below",
    "label": "ABOVE_OR_BELOW",
    "summary": "Selects the category with all its parents and all its subcategories.",
    "example": "WITH DATA CATEGORY Geography__c ABOVE_OR_BELOW europe__c",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-with-datacategory-catselection.html",
    "verified": true
  },
  {
    "id": "with-dc-and",
    "label": "AND",
    "summary": "Combines selections from different category groups; the only logical operator allowed.",
    "example": "WITH DATA CATEGORY Geography__c ABOVE_OR_BELOW europe__c AND Product__c BELOW All__c",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-with-datacategory-catselection.html",
    "verified": true
  },
  {
    "id": "with-userid",
    "label": "UserId",
    "summary": "Filters a user profile feed query to one user's feed.",
    "example": "SELECT Id FROM UserProfileFeed WITH UserId='005D0000001AamR' ORDER BY CreatedDate DESC, Id DESC LIMIT 20",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-with.html",
    "verified": true
  },
  {
    "id": "with-record-visibility-context",
    "label": "RecordVisibilityContext",
    "summary": "Sets parameters for the Visibility Service when querying record visibility attributes.",
    "example": "SELECT Id, RecordVisibility.VisibilityAttribute FROM Account WHERE Id = 'xxx' WITH RecordVisibilityContext (maxDescriptorPerRecord=100, supportsDomains=true, supportsDelegates=true)",
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_with_recordvisibilitycontext.htm",
    "verified": true
  },
  {
    "id": "groupby-field",
    "label": "field",
    "summary": "Groups rows by one or more fields; non-aggregated selected fields must be grouped.",
    "example": "SELECT LeadSource, COUNT(Name) FROM Lead GROUP BY LeadSource",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-groupby.html",
    "verified": true
  },
  {
    "id": "groupby-rollup",
    "label": "ROLLUP",
    "summary": "Adds subtotal and grand-total rows for up to three grouped fields.",
    "example": "SELECT LeadSource, COUNT(Name) cnt FROM Lead GROUP BY ROLLUP(LeadSource)",
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_groupby_rollup.htm",
    "verified": true
  },
  {
    "id": "groupby-cube",
    "label": "CUBE",
    "summary": "GROUP BY CUBE adds subtotals for all combinations of grouped fields.",
    "example": "SELECT Type, BillingCountry, GROUPING(Type) g1, GROUPING(BillingCountry) g2, COUNT(id) FROM Account GROUP BY CUBE(Type, BillingCountry)",
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_groupby_cube.htm",
    "verified": true
  },
  {
    "id": "groupby-having",
    "label": "HAVING",
    "summary": "Filters grouped results using aggregate conditions.",
    "example": "SELECT LeadSource, COUNT(Name) FROM Lead GROUP BY LeadSource HAVING COUNT(Name) > 100",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-having.html",
    "verified": true
  },
  {
    "id": "groupby-grouping-fn",
    "label": "GROUPING()",
    "summary": "Returns 1 if a row is a subtotal for the field, else 0; usable in SELECT, HAVING and ORDER BY.",
    "example": "SELECT LeadSource, GROUPING(LeadSource) g, COUNT(Name) c FROM Lead GROUP BY ROLLUP(LeadSource)",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-grouping.html",
    "verified": true
  },
  {
    "id": "orderby-field",
    "label": "field",
    "summary": "Sorts results by one or more fields.",
    "example": "SELECT Name FROM Account WHERE Industry = 'Media' ORDER BY BillingPostalCode ASC NULLS LAST LIMIT 125",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-orderby.html",
    "verified": true
  },
  {
    "id": "orderby-parent-field",
    "label": "parent field",
    "summary": "Sorts by a field reached through a lookup, such as the parent account name.",
    "example": "SELECT Id FROM Case ORDER BY Account.Name",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-orderby.html",
    "verified": true
  },
  {
    "id": "orderby-aggregate",
    "label": "aggregate",
    "summary": "Sort by an aggregate result, for example ORDER BY COUNT(Name). The ORDER BY page does not state this.",
    "example": "SELECT LeadSource, COUNT(Name) c FROM Lead GROUP BY LeadSource ORDER BY COUNT(Name) DESC",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-orderby.html",
    "verified": false
  },
  {
    "id": "orderby-grouping",
    "label": "GROUPING",
    "summary": "GROUPING() can appear in ORDER BY.",
    "example": "SELECT LeadSource, COUNT(Name) c FROM Lead GROUP BY ROLLUP(LeadSource) ORDER BY GROUPING(LeadSource)",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-grouping.html",
    "verified": true
  },
  {
    "id": "orderby-distance",
    "label": "DISTANCE",
    "summary": "ORDER BY DISTANCE(field, GEOLOCATION(lat,lon),unit) sorts nearest first.",
    "example": "SELECT Name FROM Warehouse__c ORDER BY DISTANCE(Location__c, GEOLOCATION(37.775,-122.418), 'mi') LIMIT 10",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-geolocate.html",
    "verified": true
  },
  {
    "id": "orderby-asc-desc",
    "label": "ASC / DESC",
    "summary": "Ascending (default) or descending sort.",
    "example": "ORDER BY Name DESC",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-orderby.html",
    "verified": true
  },
  {
    "id": "orderby-nulls",
    "label": "NULLS FIRST / NULLS LAST",
    "summary": "Places null values first or last; nulls sort first by default.",
    "example": "ORDER BY BillingPostalCode ASC NULLS LAST",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-orderby.html",
    "verified": true
  },
  {
    "id": "limit-n",
    "label": "LIMIT n",
    "summary": "Caps the number of rows returned.",
    "example": "SELECT Name FROM Account WHERE Industry = 'Media' LIMIT 125",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-limit.html",
    "verified": true
  },
  {
    "id": "offset-n",
    "label": "OFFSET n",
    "summary": "Skips the first n rows; used with LIMIT and ORDER BY for paging.",
    "example": "SELECT Name, Id FROM Merchandise__c ORDER BY Name LIMIT 100 OFFSET 100",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-offset.html",
    "verified": true
  },
  {
    "id": "end-for-view",
    "label": "FOR VIEW",
    "summary": "Marks retrieved records as viewed (updates LastViewedDate, adds to RecentlyViewed).",
    "example": "SELECT Name, ID FROM Contact LIMIT 1 FOR VIEW",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-for-view-for-reference.html",
    "verified": true
  },
  {
    "id": "end-for-reference",
    "label": "FOR REFERENCE",
    "summary": "Marks records as referenced from a custom interface (updates LastReferencedDate, adds to RecentlyViewed).",
    "example": "SELECT Name, ID FROM Contact LIMIT 1 FOR REFERENCE",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-for-view-for-reference.html",
    "verified": true
  },
  {
    "id": "end-update-tracking",
    "label": "UPDATE TRACKING",
    "summary": "Tracks a Knowledge article search or view for reporting.",
    "example": "SELECT Title FROM Knowledge__kav WHERE PublishStatus = 'Online' AND Language = 'en_US' UPDATE TRACKING",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-update-tracking-update-viewstat.html",
    "verified": false
  },
  {
    "id": "end-update-viewstat",
    "label": "UPDATE VIEWSTAT",
    "summary": "Updates the view statistics of a Knowledge article.",
    "example": "SELECT Title FROM Knowledge__kav WHERE PublishStatus = 'Online' AND Language = 'en_US' UPDATE VIEWSTAT",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-update-tracking-update-viewstat.html",
    "verified": false
  },
  {
    "id": "end-set-options",
    "label": "SET OPTIONS",
    "summary": "SET OPTIONS (name=value,...) at end of query: dataspace, honorEmptyStrings, explicitNamespace.",
    "example": "SELECT Id, Name FROM MyDLO__dlm WHERE Status__c = 'Active' SET OPTIONS (dataspace = 'default', honorEmptyStrings = true)",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-set-options.html",
    "verified": true
  },
  {
    "id": "end-for-update",
    "label": "FOR UPDATE",
    "summary": "FOR UPDATE locks returned records until transaction completes.",
    "example": "SELECT Id FROM Account LIMIT 2 FOR UPDATE",
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-for-update.html",
    "verified": true
  },
  {
    "id": "dl-yesterday",
    "label": "YESTERDAY",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-today",
    "label": "TODAY",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-tomorrow",
    "label": "TOMORROW",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-last-90-days",
    "label": "LAST_90_DAYS",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-next-90-days",
    "label": "NEXT_90_DAYS",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-last-week",
    "label": "LAST_WEEK",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-last-month",
    "label": "LAST_MONTH",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-last-quarter",
    "label": "LAST_QUARTER",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-last-year",
    "label": "LAST_YEAR",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-last-fiscal-quarter",
    "label": "LAST_FISCAL_QUARTER",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-last-fiscal-year",
    "label": "LAST_FISCAL_YEAR",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-this-week",
    "label": "THIS_WEEK",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-this-month",
    "label": "THIS_MONTH",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-this-quarter",
    "label": "THIS_QUARTER",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-this-year",
    "label": "THIS_YEAR",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-this-fiscal-quarter",
    "label": "THIS_FISCAL_QUARTER",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-this-fiscal-year",
    "label": "THIS_FISCAL_YEAR",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-next-week",
    "label": "NEXT_WEEK",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-next-month",
    "label": "NEXT_MONTH",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-next-quarter",
    "label": "NEXT_QUARTER",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-next-year",
    "label": "NEXT_YEAR",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-next-fiscal-quarter",
    "label": "NEXT_FISCAL_QUARTER",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-next-fiscal-year",
    "label": "NEXT_FISCAL_YEAR",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-last-n-days-n",
    "label": "LAST_N_DAYS:n",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-last-n-weeks-n",
    "label": "LAST_N_WEEKS:n",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-last-n-months-n",
    "label": "LAST_N_MONTHS:n",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-last-n-quarters-n",
    "label": "LAST_N_QUARTERS:n",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-last-n-years-n",
    "label": "LAST_N_YEARS:n",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-last-n-fiscal-quarters-n",
    "label": "LAST_N_FISCAL_QUARTERS:n",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-last-n-fiscal-years-n",
    "label": "LAST_N_FISCAL_YEARS:n",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-next-n-days-n",
    "label": "NEXT_N_DAYS:n",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-next-n-weeks-n",
    "label": "NEXT_N_WEEKS:n",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-next-n-months-n",
    "label": "NEXT_N_MONTHS:n",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-next-n-quarters-n",
    "label": "NEXT_N_QUARTERS:n",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-next-n-years-n",
    "label": "NEXT_N_YEARS:n",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-next-n-fiscal-quarters-n",
    "label": "NEXT_N_FISCAL_QUARTERS:n",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-next-n-fiscal-years-n",
    "label": "NEXT_N_FISCAL_YEARS:n",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-n-days-ago-n",
    "label": "N_DAYS_AGO:n",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-n-weeks-ago-n",
    "label": "N_WEEKS_AGO:n",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-n-months-ago-n",
    "label": "N_MONTHS_AGO:n",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-n-quarters-ago-n",
    "label": "N_QUARTERS_AGO:n",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-n-years-ago-n",
    "label": "N_YEARS_AGO:n",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-n-fiscal-quarters-ago-n",
    "label": "N_FISCAL_QUARTERS_AGO:n",
    "shared": "g-where-date-literals"
  },
  {
    "id": "dl-n-fiscal-years-ago-n",
    "label": "N_FISCAL_YEARS_AGO:n",
    "shared": "g-where-date-literals"
  },
  {
    "id": "df-calendar-month",
    "label": "CALENDAR_MONTH",
    "shared": "g-where-date-functions"
  },
  {
    "id": "df-calendar-quarter",
    "label": "CALENDAR_QUARTER",
    "shared": "g-where-date-functions"
  },
  {
    "id": "df-calendar-year",
    "label": "CALENDAR_YEAR",
    "shared": "g-where-date-functions"
  },
  {
    "id": "df-day-in-month",
    "label": "DAY_IN_MONTH",
    "shared": "g-where-date-functions"
  },
  {
    "id": "df-day-in-week",
    "label": "DAY_IN_WEEK",
    "shared": "g-where-date-functions"
  },
  {
    "id": "df-day-in-year",
    "label": "DAY_IN_YEAR",
    "shared": "g-where-date-functions"
  },
  {
    "id": "df-day-only",
    "label": "DAY_ONLY",
    "shared": "g-where-date-functions"
  },
  {
    "id": "df-fiscal-month",
    "label": "FISCAL_MONTH",
    "shared": "g-where-date-functions"
  },
  {
    "id": "df-fiscal-quarter",
    "label": "FISCAL_QUARTER",
    "shared": "g-where-date-functions"
  },
  {
    "id": "df-fiscal-year",
    "label": "FISCAL_YEAR",
    "shared": "g-where-date-functions"
  },
  {
    "id": "df-hour-in-day",
    "label": "HOUR_IN_DAY",
    "shared": "g-where-date-functions"
  },
  {
    "id": "df-week-in-month",
    "label": "WEEK_IN_MONTH",
    "shared": "g-where-date-functions"
  },
  {
    "id": "df-week-in-year",
    "label": "WEEK_IN_YEAR",
    "shared": "g-where-date-functions"
  }
];

export const restrictions = [
  {
    "id": "r-select-count-only",
    "group": "SELECT",
    "text": "COUNT() must be the only element in the SELECT list, and cannot be used with ORDER BY.",
    "itemIds": [
      "select-count-all",
      "orderby-field"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-count.html",
    "verified": true
  },
  {
    "id": "r-fields-apex-bulk",
    "group": "FIELDS",
    "text": "FIELDS(ALL)/FIELDS(CUSTOM) are not supported in Apex (inline and dynamic) or Bulk API 2.0.",
    "itemIds": [
      "select-fields-all",
      "select-fields-custom"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-fields.html",
    "verified": true
  },
  {
    "id": "r-fields-limit",
    "group": "FIELDS",
    "text": "Elsewhere (CLI, REST, SOAP) FIELDS(ALL/CUSTOM) need LIMIT of 200 or less, or WHERE Id IN with up to 200 IDs (or up to 200 ID tests joined by boolean operators).",
    "itemIds": [
      "select-fields-all",
      "select-fields-custom"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-fields.html",
    "verified": true
  },
  {
    "id": "r-fields-dup",
    "group": "FIELDS",
    "text": "Duplicate field names (e.g. Id plus FIELDS(ALL)) return INVALID_FIELD.",
    "itemIds": [
      "select-fields-all",
      "select-fields-custom",
      "select-fields-standard"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-fields.html",
    "verified": true
  },
  {
    "id": "r-fields-aggregate",
    "group": "FIELDS",
    "text": "FIELDS() can cause errors with operators that need aggregation (for example GROUP BY).",
    "itemIds": [
      "select-fields-all",
      "select-fields-custom",
      "select-fields-standard"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-fields.html",
    "verified": false
  },
  {
    "id": "r-fields-custom-empty",
    "group": "FIELDS",
    "text": "FIELDS(CUSTOM) on an object with no custom fields errors with MALFORMED_QUERY unless another field is selected.",
    "itemIds": [
      "select-fields-custom"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-fields.html",
    "verified": true
  },
  {
    "id": "r-datefn-grouped",
    "group": "Date functions",
    "text": "A date function in SELECT must also be in GROUP BY (grouping by the date field itself is the exception for date, not dateTime, fields).",
    "itemIds": [
      "select-date-functions"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-date-functions.html",
    "verified": true
  },
  {
    "id": "r-datefn-literal",
    "group": "Date functions",
    "text": "The result of a date function can't be compared with a date literal in WHERE.",
    "itemIds": [
      "select-date-functions"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-date-functions.html",
    "verified": true
  },
  {
    "id": "r-datefn-datetime",
    "group": "Date functions",
    "text": "DAY_ONLY() and HOUR_IN_DAY() work only on dateTime fields.",
    "itemIds": [
      "select-date-functions"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-date-functions.html",
    "verified": true
  },
  {
    "id": "r-datefn-fiscal",
    "group": "Date functions",
    "text": "FISCAL_MONTH/QUARTER/YEAR are not supported with custom fiscal years.",
    "itemIds": [
      "select-date-functions"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-date-functions.html",
    "verified": true
  },
  {
    "id": "r-alias-repeat",
    "group": "SELECT",
    "text": "An alias is required when the same field appears more than once with FORMAT or toLabel.",
    "itemIds": [
      "select-format",
      "select-tolabel",
      "select-alias"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-format.html",
    "verified": true
  },
  {
    "id": "r-typeof-select-only",
    "group": "TYPEOF",
    "text": "TYPEOF is allowed only in SELECT; to filter by type use the Type qualifier in WHERE.",
    "itemIds": [
      "select-typeof"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-typeof.html",
    "verified": true
  },
  {
    "id": "r-typeof-nested",
    "group": "TYPEOF",
    "text": "TYPEOF can't be nested, and can't appear in the SELECT of a semi-join subquery (it may be in the outer query).",
    "itemIds": [
      "select-typeof"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-typeof.html",
    "verified": true
  },
  {
    "id": "r-typeof-groupby",
    "group": "TYPEOF",
    "text": "TYPEOF can't be used with GROUP BY, ROLLUP, CUBE or HAVING.",
    "itemIds": [
      "select-typeof"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-typeof.html",
    "verified": true
  },
  {
    "id": "r-typeof-count-functions",
    "group": "TYPEOF",
    "text": "TYPEOF can't be used in queries that don't return objects such as COUNT(), and can't be combined with functions in SELECT.",
    "itemIds": [
      "select-typeof",
      "select-count-all"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-typeof.html",
    "verified": true
  },
  {
    "id": "r-typeof-polyfield",
    "group": "TYPEOF",
    "text": "The polymorphic field can't also appear as a relationship field in the main SELECT list.",
    "itemIds": [
      "select-typeof"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-typeof.html",
    "verified": true
  },
  {
    "id": "r-typeof-else",
    "group": "TYPEOF",
    "text": "ELSE fields must be valid for the Name object type or related-field paths within Name.",
    "itemIds": [
      "select-typeof"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-typeof.html",
    "verified": true
  },
  {
    "id": "r-typeof-bulk-pushtopic",
    "group": "TYPEOF",
    "text": "TYPEOF can't be used in Bulk API queries or in SOQL for Streaming API PushTopics.",
    "itemIds": [
      "select-typeof"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-typeof.html",
    "verified": true
  },
  {
    "id": "r-convertcurrency-where",
    "group": "convertCurrency",
    "text": "convertCurrency can't be used in WHERE (error); compare with an ISO-coded value like USD5000; can't mix ISO and non-ISO values in an IN list; only enabled active ISO codes.",
    "itemIds": [
      "select-convertcurrency"
    ],
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_querying_currency_fields.htm",
    "verified": true
  },
  {
    "id": "r-convertcurrency-orderby",
    "group": "convertCurrency",
    "text": "convertCurrency can't be used with ORDER BY.",
    "itemIds": [
      "select-convertcurrency"
    ],
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_querying_currency_fields.htm",
    "verified": true
  },
  {
    "id": "r-convertcurrency-aggregate",
    "group": "convertCurrency",
    "text": "convertCurrency can't convert aggregate results; aggregate results stay in the org's default currency; ISO-coded values fail with aggregates in HAVING.",
    "itemIds": [
      "select-convertcurrency",
      "select-sum"
    ],
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_querying_currency_fields.htm",
    "verified": true
  },
  {
    "id": "r-tolabel-orderby",
    "group": "toLabel",
    "text": "toLabel can't be used with ORDER BY, nor in WHERE for division or currency ISO code picklists; can't filter on translated record type name (use master value or ID).",
    "itemIds": [
      "select-tolabel"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-tolabel.html",
    "verified": true
  },
  {
    "id": "r-distance",
    "group": "DISTANCE",
    "text": "DISTANCE with geolocation supports only < and > in WHERE (not equality); not supported in GROUP BY; geolocation field must come first when combined with GEOLOCATION; units can't be an Apex bind variable.",
    "itemIds": [
      "select-distance-geolocation"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-geolocate.html",
    "verified": true
  },
  {
    "id": "r-using-scope-child",
    "group": "USING SCOPE",
    "text": "USING SCOPE can't be used to limit parent-child subquery results.",
    "itemIds": [
      "scope-everything"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-relationships-query-limits.html",
    "verified": true
  },
  {
    "id": "r-using-scope-objects",
    "group": "USING SCOPE",
    "text": "Supported scopes vary by object (check supportedScopes in describe); mine_and_my_groups only for ProcessInstanceWorkItem; territory scopes need territory management; scopingRule needs an activated rule.",
    "itemIds": [
      "scope-mine-and-my-groups",
      "scope-my-team-territory",
      "scope-my-territory",
      "scope-scopingrule"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-using-scope.html",
    "verified": true
  },
  {
    "id": "r-rel-child-to-parent",
    "group": "Relationships",
    "text": "Up to 55 child-to-parent relationships per query, each path up to five levels; polymorphic uses count each time.",
    "itemIds": [
      "select-parent-field",
      "select-typeof"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-relationships-query-limits.html",
    "verified": true
  },
  {
    "id": "r-rel-parent-to-child",
    "group": "Relationships",
    "text": "Up to 20 parent-to-child relationships; two levels through API 57.0, up to five levels from API 58.0 via REST, SOAP, Apex (not big objects, external objects, Bulk API/Bulk API 2.0).",
    "itemIds": [
      "select-subquery"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-relationships-query-limits.html",
    "verified": true
  },
  {
    "id": "r-agg-limit",
    "group": "Aggregates",
    "text": "LIMIT can't be used with an aggregate function unless GROUP BY is also used.",
    "itemIds": [
      "select-max"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-agg-functions.html",
    "verified": true
  },
  {
    "id": "r-where-incl-like",
    "group": "WHERE and functions",
    "text": "INCLUDES/EXCLUDES are for multi-select picklists; LIKE is for string fields.",
    "itemIds": [
      "where-op-includes",
      "where-op-excludes",
      "where-op-like"
    ],
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_comparisonoperators.htm",
    "verified": true
  },
  {
    "id": "r-where-datefn-literal",
    "group": "WHERE and functions",
    "text": "A date function's result can't be compared with a date literal.",
    "itemIds": [
      "where-date-function",
      "dl-yesterday",
      "dl-today",
      "dl-tomorrow",
      "dl-last-90-days",
      "dl-next-90-days",
      "dl-last-week",
      "dl-last-month",
      "dl-last-quarter",
      "dl-last-year",
      "dl-last-fiscal-quarter",
      "dl-last-fiscal-year",
      "dl-this-week",
      "dl-this-month",
      "dl-this-quarter",
      "dl-this-year",
      "dl-this-fiscal-quarter",
      "dl-this-fiscal-year",
      "dl-next-week",
      "dl-next-month",
      "dl-next-quarter",
      "dl-next-year",
      "dl-next-fiscal-quarter",
      "dl-next-fiscal-year",
      "dl-last-n-days-n",
      "dl-last-n-weeks-n",
      "dl-last-n-months-n",
      "dl-last-n-quarters-n",
      "dl-last-n-years-n",
      "dl-last-n-fiscal-quarters-n",
      "dl-last-n-fiscal-years-n",
      "dl-next-n-days-n",
      "dl-next-n-weeks-n",
      "dl-next-n-months-n",
      "dl-next-n-quarters-n",
      "dl-next-n-years-n",
      "dl-next-n-fiscal-quarters-n",
      "dl-next-n-fiscal-years-n",
      "dl-n-days-ago-n",
      "dl-n-weeks-ago-n",
      "dl-n-months-ago-n",
      "dl-n-quarters-ago-n",
      "dl-n-years-ago-n",
      "dl-n-fiscal-quarters-ago-n",
      "dl-n-fiscal-years-ago-n"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-date-functions.html",
    "verified": true
  },
  {
    "id": "r-where-dateonly-hour",
    "group": "WHERE and functions",
    "text": "DAY_ONLY and HOUR_IN_DAY work only with dateTime fields.",
    "itemIds": [
      "df-day-only",
      "df-hour-in-day"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-date-functions.html",
    "verified": true
  },
  {
    "id": "r-where-fiscal-fn",
    "group": "WHERE and functions",
    "text": "FISCAL_MONTH/QUARTER/YEAR functions are not supported if custom fiscal years are enabled.",
    "itemIds": [
      "df-fiscal-month",
      "df-fiscal-quarter",
      "df-fiscal-year"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-date-functions.html",
    "verified": true
  },
  {
    "id": "r-where-distance",
    "group": "WHERE and functions",
    "text": "DISTANCE takes only < or > in WHERE; field must precede GEOLOCATION; works in WHERE and ORDER BY, not GROUP BY.",
    "itemIds": [
      "where-distance"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-geolocate.html",
    "verified": true
  },
  {
    "id": "r-where-formula",
    "group": "WHERE and functions",
    "text": "FORMULA is WHERE only (not SELECT), supports only + and -; date and dateTime can't be mixed.",
    "itemIds": [
      "where-formula"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-formula.html",
    "verified": true
  },
  {
    "id": "r-where-converttimezone",
    "group": "WHERE and functions",
    "text": "convertTimezone() can only be used inside a date function.",
    "itemIds": [
      "where-long-converttimezone"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-convert-time-zone.html",
    "verified": true
  },
  {
    "id": "r-where-tolabel-orderby",
    "group": "WHERE and functions",
    "text": "toLabel() cannot be used with ORDER BY.",
    "itemIds": [
      "select-tolabel",
      "where-tolabel",
      "orderby-field"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-tolabel.html",
    "verified": true
  },
  {
    "id": "r-semi-no-or-not",
    "group": "Semi- and anti-joins",
    "text": "No OR with subqueries and don't combine NOT with semi/anti-joins; no more than two IN/NOT IN statements per WHERE.",
    "itemIds": [
      "where-val-subquery",
      "where-op-in",
      "where-op-not-in"
    ],
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_comparisonoperators.htm",
    "verified": true
  },
  {
    "id": "r-semi-nesting",
    "group": "Semi- and anti-joins",
    "text": "Not nested in another semi/anti-join, not in HAVING, not in a subquery's WHERE.",
    "itemIds": [
      "where-val-subquery"
    ],
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_comparisonoperators.htm",
    "verified": true
  },
  {
    "id": "r-semi-left",
    "group": "Semi- and anti-joins",
    "text": "Left operand is a single ID or reference field, no relationship traversal (Account.Id invalid).",
    "itemIds": [
      "where-val-subquery"
    ],
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_comparisonoperators.htm",
    "verified": true
  },
  {
    "id": "r-semi-subquery",
    "group": "Semi- and anti-joins",
    "text": "Subquery selects one foreign key column (no dot notation) of the same type as the left field, on a different object than the main query; no COUNT, ORDER BY, LIMIT, FOR UPDATE.",
    "itemIds": [
      "where-val-subquery"
    ],
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_comparisonoperators.htm",
    "verified": true
  },
  {
    "id": "r-semi-objects",
    "group": "Semi- and anti-joins",
    "text": "Not supported on ActivityHistory, Attachments, Event, Note, OpenActivity, tag objects, Task.",
    "itemIds": [
      "where-val-subquery"
    ],
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_comparisonoperators.htm",
    "verified": true
  },
  {
    "id": "r-like",
    "group": "LIKE",
    "text": "LIKE is for string fields only, pattern in single quotes; \\_ and \\% only valid in LIKE.",
    "itemIds": [
      "where-op-like",
      "where-long-like-escapes"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-quotedstringescapes.html",
    "verified": true
  },
  {
    "id": "r-includes-api",
    "group": "INCLUDES/EXCLUDES",
    "text": "From API 39.0, multi-select values are queried by API name.",
    "itemIds": [
      "where-op-includes",
      "where-op-excludes"
    ],
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_querying_multiselect_picklists.htm",
    "verified": true
  },
  {
    "id": "r-bind",
    "group": "Bind variables",
    "text": "Bind variables (:name) are allowed in WHERE values, IN and NOT IN lists, LIMIT, OFFSET and WITH DIVISION, but not for DISTANCE units.",
    "itemIds": [
      "where-val-bind"
    ],
    "url": "https://developer.salesforce.com/docs/platform/apex-dev/references/apex-dev/langcon-apex-soql-variables.html",
    "verified": true
  },
  {
    "id": "r-where-string-len",
    "group": "WHERE and functions",
    "text": "Strings in WHERE cannot exceed 4,000 characters (not for Apex queries with IN).",
    "itemIds": [
      "where-val-string"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-conditionexpression.html",
    "verified": true
  },
  {
    "id": "r-with-dc-objects",
    "group": "WITH",
    "text": "DATA CATEGORY applies to KnowledgeArticleVersion, article types and Question only.",
    "itemIds": [
      "with-data-category"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-with-datacategory.html",
    "verified": true
  },
  {
    "id": "r-with-dc-and-only",
    "group": "WITH",
    "text": "DATA CATEGORY: AND only, no OR.",
    "itemIds": [
      "with-dc-and"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-with-datacategory.html",
    "verified": true
  },
  {
    "id": "r-with-dc-three",
    "group": "WITH",
    "text": "At most three data category conditions.",
    "itemIds": [
      "with-data-category"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-with-datacategory.html",
    "verified": true
  },
  {
    "id": "r-with-dc-bind",
    "group": "WITH",
    "text": "DATA CATEGORY does not support bind variables.",
    "itemIds": [
      "with-data-category"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-with-datacategory.html",
    "verified": true
  },
  {
    "id": "r-with-rvc-param",
    "group": "WITH",
    "text": "RecordVisibilityContext needs at least one parameter.",
    "itemIds": [
      "with-record-visibility-context"
    ],
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_with_recordvisibilitycontext.htm",
    "verified": true
  },
  {
    "id": "r-with-modes-apex",
    "group": "WITH",
    "text": "USER_MODE, SYSTEM_MODE and SECURITY_ENFORCED are described for Apex.",
    "itemIds": [
      "with-user-mode",
      "with-system-mode",
      "with-security-enforced"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-with.html",
    "verified": false
  },
  {
    "id": "r-with-secenf-67",
    "group": "WITH",
    "text": "WITH SECURITY_ENFORCED cannot be used in Apex SOQL SELECT from API 67.0.",
    "itemIds": [
      "with-security-enforced"
    ],
    "url": "https://developer.salesforce.com/docs/platform/apex-ref/references/apex-ref/versioned-behavior-changes.html",
    "verified": true
  },
  {
    "id": "r-groupby-nonagg",
    "group": "GROUP BY",
    "text": "With aggregates, all non-aggregated selected fields must be in GROUP BY.",
    "itemIds": [
      "groupby-field"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-groupby.html",
    "verified": true
  },
  {
    "id": "r-groupby-rollup-three",
    "group": "GROUP BY",
    "text": "ROLLUP and CUBE take up to three fields. With CUBE, all fields go inside the parentheses; it cannot be mixed with a plain GROUP BY list.",
    "itemIds": [
      "groupby-rollup"
    ],
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_groupby_rollup.htm",
    "verified": true
  },
  {
    "id": "r-having-fields",
    "group": "GROUP BY",
    "text": "HAVING non-aggregated fields must be grouped; no semi/anti-join subqueries in HAVING.",
    "itemIds": [
      "groupby-having"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-having.html",
    "verified": true
  },
  {
    "id": "r-limit-agg",
    "group": "GROUP BY",
    "text": "LIMIT with an aggregate function requires GROUP BY.",
    "itemIds": [
      "limit-n"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-limit.html",
    "verified": true
  },
  {
    "id": "r-groupby-others",
    "group": "GROUP BY",
    "text": "GROUP BY cannot use formula or non-groupable fields or __r child expressions, and the grouped result cannot be paged with SOAP queryMore() or a REST query locator.",
    "itemIds": [
      "groupby-field"
    ],
    "url": "https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_group_by_considerations.htm",
    "verified": true
  },
  {
    "id": "r-orderby-types",
    "group": "ORDER BY",
    "text": "Not supported on multi-select picklist, rich text, long text area, encrypted, data category group reference fields.",
    "itemIds": [
      "orderby-field"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-orderby.html",
    "verified": true
  },
  {
    "id": "r-orderby-nulls-rel",
    "group": "ORDER BY",
    "text": "NULLS FIRST/LAST not supported on nullable relationship fields.",
    "itemIds": [
      "orderby-nulls"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-orderby.html",
    "verified": true
  },
  {
    "id": "r-offset-max",
    "group": "Paging",
    "text": "OFFSET at most 2,000.",
    "itemIds": [
      "offset-n"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-offset.html",
    "verified": true
  },
  {
    "id": "r-offset-bulk-stream",
    "group": "Paging",
    "text": "OFFSET not supported in Bulk API or Streaming API SOQL; works in SOAP, REST, Apex.",
    "itemIds": [
      "offset-n"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-offset.html",
    "verified": true
  },
  {
    "id": "r-offset-subquery",
    "group": "Paging",
    "text": "OFFSET not allowed in WHERE subqueries; in child subqueries only a pilot with parent LIMIT 1.",
    "itemIds": [
      "offset-n"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-offset.html",
    "verified": true
  },
  {
    "id": "r-set-options-dataspace",
    "group": "Ending",
    "text": "dataspace is for DLO queries and returns zero records if left out; it is not supported for DMO.",
    "itemIds": [
      "end-set-options"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-set-options.html",
    "verified": true
  },
  {
    "id": "r-rel-limits",
    "group": "Relationships",
    "text": "A query can include up to 55 child-to-parent and up to 20 parent-to-child relationships. Child-to-parent goes five levels deep; parent-to-child goes five levels from API 58.0 in REST, SOAP and Apex, not in Bulk API or Bulk API 2.0.",
    "itemIds": [
      "select-parent-field",
      "select-subquery"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-relationships-query-limits.html",
    "verified": true
  },
  {
    "id": "r-special-external",
    "group": "Special objects",
    "text": "External objects: unsupported AVG, MAX, MIN, SUM, HAVING, GROUP BY, COUNT(fieldName), EXCLUDES, INCLUDES, LIKE, FOR VIEW, FOR REFERENCE, toLabel(), TYPEOF, WITH. COUNT() ok if Request Row Counts enabled.",
    "itemIds": [],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-limits.html",
    "verified": true
  },
  {
    "id": "r-special-cmdt",
    "group": "Special objects",
    "text": "Custom metadata types have a reduced syntax: one object in FROM, and ORDER BY only on non-relationship fields.",
    "itemIds": [],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-limits.html",
    "verified": true
  },
  {
    "id": "r-agg-currency",
    "group": "Aggregates",
    "text": "Aggregate results on currency fields default to the system currency.",
    "itemIds": [
      "select-sum",
      "select-avg",
      "select-min",
      "select-max"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-agg-functions-field-types.html",
    "verified": true
  },
  {
    "id": "r-count-groupby",
    "group": "SELECT",
    "text": "COUNT() cannot be combined with GROUP BY.",
    "itemIds": [
      "select-count-all",
      "groupby-field"
    ],
    "url": "",
    "verified": false
  },
  {
    "id": "r-for-update-orderby",
    "group": "Ending",
    "text": "FOR UPDATE cannot be used with ORDER BY.",
    "itemIds": [
      "end-for-update",
      "orderby-field"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-for-update.html",
    "verified": true
  },
  {
    "id": "r-for-update-apex",
    "group": "Ending",
    "text": "FOR UPDATE is described for Apex only.",
    "itemIds": [
      "end-for-update"
    ],
    "url": "https://developer.salesforce.com/docs/platform/salesforce-soql-sosl/guide/sforce-api-calls-soql-select-for-update.html",
    "verified": false
  }
];

export const conflicts = [
  {
    "restrictionId": "r-select-count-only",
    "when": "select-count-all",
    "blocks": [
      "select-field",
      "select-parent-field",
      "select-alias",
      "select-subquery",
      "select-fields-all",
      "select-fields-custom",
      "select-fields-standard",
      "select-count-field",
      "select-count-distinct",
      "select-sum",
      "select-avg",
      "select-min",
      "select-max",
      "select-grouping",
      "select-tolabel",
      "select-format",
      "select-convertcurrency",
      "select-distance-geolocation",
      "select-date-functions",
      "select-typeof",
      "orderby-field",
      "orderby-parent-field",
      "orderby-aggregate",
      "orderby-grouping",
      "orderby-distance"
    ]
  },
  {
    "restrictionId": "r-count-groupby",
    "when": "select-count-all",
    "blocks": [
      "groupby-field",
      "groupby-rollup",
      "groupby-cube"
    ]
  },
  {
    "restrictionId": "r-typeof-groupby",
    "when": "select-typeof",
    "blocks": [
      "groupby-field",
      "groupby-rollup",
      "groupby-cube",
      "groupby-having"
    ]
  },
  {
    "restrictionId": "r-typeof-count-functions",
    "when": "select-typeof",
    "blocks": [
      "select-count-all",
      "select-count-field",
      "select-count-distinct",
      "select-sum",
      "select-avg",
      "select-min",
      "select-max",
      "select-grouping",
      "select-tolabel",
      "select-format",
      "select-convertcurrency",
      "select-distance-geolocation",
      "select-date-functions"
    ]
  },
  {
    "restrictionId": "r-fields-aggregate",
    "when": "select-fields-all",
    "blocks": [
      "select-count-all",
      "select-count-field",
      "select-count-distinct",
      "select-sum",
      "select-avg",
      "select-min",
      "select-max",
      "select-grouping"
    ]
  },
  {
    "restrictionId": "r-fields-aggregate",
    "when": "select-fields-custom",
    "blocks": [
      "select-count-all",
      "select-count-field",
      "select-count-distinct",
      "select-sum",
      "select-avg",
      "select-min",
      "select-max",
      "select-grouping"
    ]
  },
  {
    "restrictionId": "r-fields-aggregate",
    "when": "select-fields-standard",
    "blocks": [
      "select-count-all",
      "select-count-field",
      "select-count-distinct",
      "select-sum",
      "select-avg",
      "select-min",
      "select-max",
      "select-grouping"
    ]
  },
  {
    "restrictionId": "r-for-update-orderby",
    "when": "end-for-update",
    "blocks": [
      "orderby-field",
      "orderby-parent-field",
      "orderby-aggregate",
      "orderby-grouping",
      "orderby-distance"
    ]
  },
  {
    "restrictionId": "r-fields-apex-bulk",
    "when": "context:apex",
    "blocks": [
      "select-fields-all",
      "select-fields-custom"
    ]
  },
  {
    "restrictionId": "r-for-update-apex",
    "when": "context:rest-soap",
    "blocks": [
      "end-for-update"
    ]
  },
  {
    "restrictionId": "r-with-modes-apex",
    "when": "context:rest-soap",
    "blocks": [
      "with-user-mode",
      "with-system-mode",
      "with-security-enforced"
    ]
  },
  {
    "restrictionId": "r-for-update-apex",
    "when": "context:bulk",
    "blocks": [
      "end-for-update"
    ]
  },
  {
    "restrictionId": "r-with-modes-apex",
    "when": "context:bulk",
    "blocks": [
      "with-user-mode",
      "with-system-mode",
      "with-security-enforced"
    ]
  },
  {
    "restrictionId": "r-offset-bulk-stream",
    "when": "context:bulk",
    "blocks": [
      "offset-n"
    ]
  },
  {
    "restrictionId": "r-typeof-bulk-pushtopic",
    "when": "context:bulk",
    "blocks": [
      "select-typeof"
    ]
  },
  {
    "restrictionId": "r-fields-apex-bulk",
    "when": "context:bulk",
    "blocks": [
      "select-fields-all",
      "select-fields-custom"
    ]
  }
];
