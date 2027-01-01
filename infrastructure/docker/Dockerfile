# ============================================================================
# Frappe bench image with ERPNext + custom_ecommerce
# Builds on top of the official frappe/frappe image (frappe_docker approach)
# and installs the custom app from this monorepo.
#
#   docker build -f infrastructure/docker/Dockerfile -t debenox/erpnext .
# ============================================================================

ARG FRAPPE_BRANCH=version-15-hotfix
FROM frappe/frappe:${FRAPPE_BRANCH}

ARG FRAPPE_BRANCH=version-15-hotfix

USER frappe
WORKDIR /home/frappe/frappe-bench

# --- Install ERPNext (native app, from the official repo) ------------------
RUN bench get-app erpnext --branch "${FRAPPE_BRANCH}"

# --- Install the custom e-commerce app (copied from this monorepo) ---------
COPY --chown=frappe:frappe frappe-apps/custom_ecommerce /home/frappe/frappe-bench/apps/custom_ecommerce

# --- Build assets and apply schema -----------------------------------------
RUN bench setup requirements --node \
    && bench build --app custom_ecommerce \
    && bench migrate \
    && bench clear-cache

USER frappe
