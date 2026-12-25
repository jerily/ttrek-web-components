set(source "${CMAKE_CURRENT_LIST_DIR}/..")
file(REMOVE_RECURSE "${workspace}/assets")
file(COPY "${source}/assets" "${source}/package.json" "${source}/package-lock.json"
    "${source}/bundles.json" "${source}/build.mjs" "${source}/three-guard.mjs" DESTINATION "${workspace}"
    PATTERN "node_modules" EXCLUDE)
