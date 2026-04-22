import io
import json
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import plotly.express as px
import plotly.io as pio
import seaborn as sns
import statsmodels.api as sm
import streamlit as st
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas
from scipy import stats
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.linear_model import LinearRegression
from sklearn.preprocessing import StandardScaler
from statsmodels.tsa.stattools import acf


st.set_page_config(
    page_title="Lumino Python Analysis Studio",
    page_icon=":bar_chart:",
    layout="wide",
    initial_sidebar_state="expanded",
)


DASHBOARD_SESSION_DIR = Path(__file__).resolve().parent / "dashboard_sessions"

LIBRARY_CATALOG = {
    "Pandas": {
        "description": "The easy table helper. Great for reading, sorting, and checking your data.",
        "functions": {
            "describe": "Show a simple summary of the numbers and words",
            "dtypes": "Tell me what kind of data is in each column",
            "missing": "Count blanks and missing cells",
            "correlation": "Show which number columns move together",
            "groupby": "Group the data by a label and compare totals",
        },
    },
    "NumPy": {
        "description": "The number cruncher. Good for fast math and comparing numeric columns.",
        "functions": {
            "array_stats": "Show average, middle value, and spread",
            "percentiles": "Show the 25%, 50%, and 75% checkpoints",
            "covariance": "Show how numeric columns change together",
        },
    },
    "Matplotlib": {
        "description": "The classic chart maker. Good for neat report-style pictures.",
        "functions": {
            "histogram": "Make a bar-style picture of value frequencies",
            "boxplot": "Show spread and outliers with box plots",
            "trend": "Draw a simple trend line across the rows",
        },
    },
    "Seaborn": {
        "description": "The pattern finder. Great for heatmaps and pretty statistical charts.",
        "functions": {
            "heatmap": "Color the strongest patterns in the data",
            "distribution": "Show the shape of one numeric column",
            "countplot": "Count how many times each label appears",
        },
    },
    "Plotly": {
        "description": "The interactive explorer. Great for clickable and playful charts.",
        "functions": {
            "interactive_bar": "Rank columns from biggest to smallest",
            "interactive_scatter": "Compare two number columns with dots",
            "interactive_line": "Show changing values over the rows",
        },
    },
    "Scikit-learn": {
        "description": "The machine-learning toolbox. Good for grouping and prediction.",
        "functions": {
            "linear_regression": "Try a simple prediction line",
            "kmeans": "Group similar rows into clusters",
            "pca": "Shrink many numeric columns into two easy axes",
        },
    },
    "SciPy": {
        "description": "The science checker. Good for testing relationships and unusual values.",
        "functions": {
            "pearson": "Test how strongly two numeric columns match",
            "normaltest": "Check if number columns look normal",
            "zscore": "Spot values that look far away from the rest",
        },
    },
    "Statsmodels": {
        "description": "The deep stats helper. Good for detailed models and explanation.",
        "functions": {
            "ols": "Build a detailed regression report",
            "quantile": "Fit a middle-line regression",
            "acf": "Check repeated patterns over time-like rows",
        },
    },
}


CHART_TYPES = [
    "Line Chart",
    "Bar Chart",
    "Scatter",
    "Area Chart",
    "Pie Chart",
    "Bubble Chart",
    "Histogram",
    "Box Plot",
    "Violin Plot",
    "Heatmap",
    "Pair Plot",
]


def initialize_state():
    st.session_state.setdefault("page", "Upload & Library Selection")
    st.session_state.setdefault("dataset_name", None)
    st.session_state.setdefault("dataframe", None)
    st.session_state.setdefault("upload_signature", None)
    st.session_state.setdefault("selected_libraries", [])
    st.session_state.setdefault("selected_functions", {})
    st.session_state.setdefault("active_session_id", None)


@st.cache_data(show_spinner=False)
def load_dataframe(file_name, file_bytes):
    suffix = Path(file_name).suffix.lower()
    buffer = io.BytesIO(file_bytes)

    if suffix == ".csv":
        try:
            return pd.read_csv(buffer)
        except UnicodeDecodeError:
            buffer.seek(0)
            return pd.read_csv(buffer, encoding="latin1")

    if suffix in {".xlsx", ".xls"}:
        return pd.read_excel(buffer, engine="openpyxl")

    if suffix == ".json":
        return pd.read_json(buffer)

    raise ValueError("Unsupported file type. Please upload CSV, Excel, or JSON.")


@st.cache_data(show_spinner=False)
def load_dataframe_from_path(file_path):
    path_obj = Path(file_path)
    suffix = path_obj.suffix.lower()
    if suffix == ".csv":
        try:
            return pd.read_csv(path_obj)
        except UnicodeDecodeError:
            return pd.read_csv(path_obj, encoding="latin1")
    if suffix in {".xlsx", ".xls"}:
        return pd.read_excel(path_obj, engine="openpyxl")
    if suffix == ".json":
        return pd.read_json(path_obj)
    raise ValueError("Unsupported session dataset type.")


def load_dashboard_session(session_id):
    metadata_path = DASHBOARD_SESSION_DIR / session_id / "metadata.json"
    if not metadata_path.exists():
        return None
    return json.loads(metadata_path.read_text())


def sync_dataset_from_query():
    session_id = st.query_params.get("session")
    if not session_id or session_id == st.session_state.active_session_id:
        return

    metadata = load_dashboard_session(session_id)
    if not metadata:
        st.warning("The shared dashboard session could not be found.")
        return

    dataset_path = metadata.get("datasetPath")
    if not dataset_path or not Path(dataset_path).exists():
        st.warning("The uploaded dataset for this dashboard session is missing.")
        return

    df = load_dataframe_from_path(dataset_path)
    st.session_state.dataframe = df
    st.session_state.dataset_name = metadata.get("originalName", "Uploaded dataset")
    st.session_state.upload_signature = (st.session_state.dataset_name, len(df))
    st.session_state.active_session_id = session_id

    if not st.session_state.selected_libraries:
        st.session_state.selected_libraries = ["Pandas", "Plotly"]
    if not st.session_state.selected_functions:
        st.session_state.selected_functions = {
            "Pandas": ["describe", "missing"],
            "Plotly": ["interactive_bar"],
        }


def get_numeric_columns(df):
    return df.select_dtypes(include=[np.number]).columns.tolist()


def get_categorical_columns(df):
    return df.select_dtypes(exclude=[np.number]).columns.tolist()


def dataset_overview(df):
    numeric_cols = get_numeric_columns(df)
    categorical_cols = get_categorical_columns(df)
    return {
        "rows": int(df.shape[0]),
        "columns": int(df.shape[1]),
        "missing_cells": int(df.isna().sum().sum()),
        "numeric_columns": numeric_cols,
        "categorical_columns": categorical_cols,
    }


def require_numeric(df, minimum=1):
    numeric_cols = get_numeric_columns(df)
    if len(numeric_cols) < minimum:
        st.warning(f"This analysis needs at least {minimum} numeric column(s).")
        return None
    return numeric_cols


def safe_float(value):
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def build_report_payload(df, selected_libraries, selected_functions, dataset_name=None):
    overview = dataset_overview(df)
    numeric_cols = get_numeric_columns(df)
    numeric_summary = {}
    if numeric_cols:
        describe_df = df[numeric_cols].describe().transpose().fillna(0)
        numeric_summary = describe_df.to_dict(orient="index")

    payload = {
        "dataset_name": dataset_name or "Uploaded dataset",
        "overview": overview,
        "selected_libraries": selected_libraries,
        "selected_functions": selected_functions,
        "numeric_summary": numeric_summary,
        "missing_values": df.isna().sum().to_dict(),
        "preview": df.head(20).fillna("").to_dict(orient="records"),
    }
    return payload


def build_text_report(payload):
    lines = [
        "Lumino Python Analysis Report",
        f"Dataset: {payload['dataset_name']}",
        f"Rows: {payload['overview']['rows']}",
        f"Columns: {payload['overview']['columns']}",
        f"Missing Cells: {payload['overview']['missing_cells']}",
        "",
        "Selected Libraries:",
    ]

    for library in payload["selected_libraries"]:
        functions = payload["selected_functions"].get(library, [])
        lines.append(f"- {library}: {', '.join(functions) if functions else 'No functions selected'}")

    lines.append("")
    lines.append("Top Numeric Summary:")
    for column, stats_map in list(payload["numeric_summary"].items())[:8]:
        mean_value = stats_map.get("mean", 0)
        std_value = stats_map.get("std", 0)
        lines.append(f"- {column}: mean={mean_value:.3f}, std={std_value:.3f}")

    return "\n".join(lines)


def build_chart_images(df):
    images = []
    numeric_cols = get_numeric_columns(df)
    if numeric_cols:
        means = df[numeric_cols].mean().sort_values(ascending=False).head(8)
        fig, ax = plt.subplots(figsize=(8, 4))
        means.plot(kind="bar", ax=ax, color="#38bdf8")
        ax.set_title("Top Numeric Means")
        ax.set_ylabel("Mean")
        fig.tight_layout()
        buffer = io.BytesIO()
        fig.savefig(buffer, format="png", dpi=180, bbox_inches="tight")
        buffer.seek(0)
        images.append(("Top Numeric Means", buffer))
        plt.close(fig)

    missing = df.isna().sum().sort_values(ascending=False).head(8)
    fig, ax = plt.subplots(figsize=(8, 4))
    missing.plot(kind="bar", ax=ax, color="#f59e0b")
    ax.set_title("Missing Values by Column")
    ax.set_ylabel("Missing cells")
    fig.tight_layout()
    buffer = io.BytesIO()
    fig.savefig(buffer, format="png", dpi=180, bbox_inches="tight")
    buffer.seek(0)
    images.append(("Missing Values by Column", buffer))
    plt.close(fig)

    return images


def build_pdf_report(payload, df):
    pdf_buffer = io.BytesIO()
    pdf = canvas.Canvas(pdf_buffer, pagesize=letter)
    width, height = letter
    y = height - 50

    pdf.setFont("Helvetica-Bold", 18)
    pdf.drawString(40, y, "Lumino Python Analysis Report")
    y -= 26
    pdf.setFont("Helvetica", 11)
    pdf.drawString(40, y, f"Dataset: {payload['dataset_name']}")
    y -= 18
    pdf.drawString(
        40,
        y,
        f"Rows: {payload['overview']['rows']}   Columns: {payload['overview']['columns']}   Missing Cells: {payload['overview']['missing_cells']}",
    )
    y -= 26

    pdf.setFont("Helvetica-Bold", 12)
    pdf.drawString(40, y, "Selected Libraries")
    y -= 18
    pdf.setFont("Helvetica", 10)
    for library in payload["selected_libraries"]:
        functions = payload["selected_functions"].get(library, [])
        line = f"- {library}: {', '.join(functions) if functions else 'No functions selected'}"
        pdf.drawString(48, y, line[:110])
        y -= 14

    y -= 10
    pdf.setFont("Helvetica-Bold", 12)
    pdf.drawString(40, y, "Top Numeric Summary")
    y -= 18
    pdf.setFont("Helvetica", 10)
    for column, stats_map in list(payload["numeric_summary"].items())[:6]:
        line = (
            f"- {column}: mean={stats_map.get('mean', 0):.3f}, std={stats_map.get('std', 0):.3f}, "
            f"min={stats_map.get('min', 0):.3f}, max={stats_map.get('max', 0):.3f}"
        )
        pdf.drawString(48, y, line[:112])
        y -= 14

    for title, image_buffer in build_chart_images(df):
        if y < 280:
            pdf.showPage()
            y = height - 50
        pdf.setFont("Helvetica-Bold", 12)
        pdf.drawString(40, y, title)
        y -= 14
        image = ImageReader(image_buffer)
        pdf.drawImage(image, 40, y - 190, width=520, height=180, preserveAspectRatio=True)
        y -= 210

    pdf.showPage()
    pdf.save()
    pdf_buffer.seek(0)
    return pdf_buffer.getvalue()


def figure_to_png_bytes(fig):
    if fig is None:
        return None

    return pio.to_image(fig, format="png", scale=2)


def render_upload_page():
    st.title("Window 1: Data Upload & Library Selection")
    st.caption(
        "Upload a dataset, let the app look through it automatically, then choose the toolboxes "
        "and actions you want to use."
    )

    uploaded_file = st.file_uploader(
        "Upload CSV, Excel, or JSON",
        type=["csv", "xlsx", "xls", "json"],
        help="The app reads the file right away and prepares the next windows for you.",
    )

    if uploaded_file is not None:
        signature = (uploaded_file.name, uploaded_file.size)
        if signature != st.session_state.upload_signature:
            try:
                df = load_dataframe(uploaded_file.name, uploaded_file.getvalue())
            except Exception as exc:
                st.error(str(exc))
                return

            if df.empty:
                st.error("The uploaded dataset is empty.")
                return

            st.session_state.dataframe = df
            st.session_state.dataset_name = uploaded_file.name
            st.session_state.upload_signature = signature

    df = st.session_state.dataframe
    if df is None:
        st.info("Upload a dataset to unlock the library and chart workflow.")
        return

    overview = dataset_overview(df)
    metric_cols = st.columns(5)
    metric_cols[0].metric("Dataset", st.session_state.dataset_name)
    metric_cols[1].metric("Rows", overview["rows"])
    metric_cols[2].metric("Columns", overview["columns"])
    metric_cols[3].metric("Numeric", len(overview["numeric_columns"]))
    metric_cols[4].metric("Missing Cells", overview["missing_cells"])

    preview_col, profile_col = st.columns([1.4, 1])
    with preview_col:
        st.subheader("Preview")
        st.dataframe(df.head(20), use_container_width=True)
    with profile_col:
        st.subheader("Automatic Profile")
        dtype_df = pd.DataFrame(
            {"column": df.columns, "dtype": [str(dtype) for dtype in df.dtypes]}
        )
        st.dataframe(dtype_df, use_container_width=True, hide_index=True)

    st.markdown("---")
    st.subheader("Select Libraries and Functions")
    st.write(
        "You can pick many libraries at the same time, and many actions inside each one."
    )

    selected_libraries = []
    selected_functions = {}

    for library_name, library_config in LIBRARY_CATALOG.items():
        with st.expander(f"{library_name} - {library_config['description']}", expanded=False):
            enabled = st.checkbox(
                f"Use {library_name}",
                key=f"use_{library_name}",
                value=library_name in st.session_state.selected_libraries,
            )
            function_options = list(library_config["functions"].keys())
            default_labels = st.session_state.selected_functions.get(library_name, [])
            chosen = st.multiselect(
                f"Functions for {library_name}",
                options=function_options,
                default=default_labels,
                format_func=lambda key: library_config["functions"][key],
                key=f"functions_{library_name}",
                disabled=not enabled,
            )

            if enabled:
                selected_libraries.append(library_name)
                selected_functions[library_name] = chosen

                function_df = pd.DataFrame(
                    [
                        {"function_id": key, "tool": label}
                        for key, label in library_config["functions"].items()
                    ]
                )
                st.dataframe(function_df, use_container_width=True, hide_index=True)

    st.session_state.selected_libraries = selected_libraries
    st.session_state.selected_functions = selected_functions

    next_disabled = not selected_libraries
    if st.button("Continue to Window 2: Chart Builder", disabled=next_disabled, type="primary"):
        st.session_state.page = "Visualization Builder"
        st.rerun()


def render_chart_builder():
    st.title("Window 2: Visualization Selection")
    st.caption(
        "Build interactive charts dynamically after choosing your libraries and functions."
    )

    df = st.session_state.dataframe
    if df is None:
        st.warning("Upload a dataset first.")
        return

    numeric_cols = get_numeric_columns(df)
    categorical_cols = get_categorical_columns(df)
    all_columns = df.columns.tolist()

    config_col, chart_col = st.columns([1, 1.6])

    with config_col:
        chart_type = st.selectbox("Chart Type", CHART_TYPES)
        x_col = st.selectbox("X Axis", ["Index"] + all_columns)
        default_y = numeric_cols[: min(2, len(numeric_cols))]
        y_cols = st.multiselect(
            "Y Axis / Measures",
            options=numeric_cols,
            default=default_y,
        help="Pick one or more number columns for the chart.",
        )
        color_col = st.selectbox("Color Grouping", ["None"] + categorical_cols)
        size_col = st.selectbox("Bubble Size", ["None"] + numeric_cols)
        max_rows = st.slider("Rows to visualize", 20, min(len(df), 5000), min(len(df), 300))
        st.info(
            "Chosen toolboxes: "
            + (", ".join(st.session_state.selected_libraries) or "None yet")
        )
        back_col, next_col = st.columns(2)
        with back_col:
            if st.button("Back to Upload"):
                st.session_state.page = "Upload & Library Selection"
                st.rerun()
        with next_col:
            if st.button("Open Results Window", type="primary"):
                st.session_state.page = "Results Lab"
                st.rerun()

    with chart_col:
        st.subheader("Interactive Chart Preview")
        viz_df = df.head(max_rows).copy()
        preview_figure = None
        preview_warning = None
        if x_col == "Index":
            viz_df = viz_df.reset_index().rename(columns={"index": "Index"})
            resolved_x = "Index"
        else:
            resolved_x = x_col

        if chart_type in {"Line Chart", "Bar Chart"}:
            if not y_cols:
                preview_warning = "Choose at least one numeric column for this chart."
            else:
                melted = viz_df[[resolved_x] + y_cols].melt(
                    id_vars=resolved_x,
                    value_vars=y_cols,
                    var_name="metric",
                    value_name="value",
                )
                preview_figure = (
                    px.line(melted, x=resolved_x, y="value", color="metric")
                    if chart_type == "Line Chart"
                    else px.bar(
                        melted,
                        x=resolved_x,
                        y="value",
                        color="metric",
                        barmode="group",
                    )
                )
        elif chart_type == "Area Chart":
            if not y_cols:
                preview_warning = "Choose at least one numeric column for an area chart."
            else:
                melted = viz_df[[resolved_x] + y_cols].melt(
                    id_vars=resolved_x,
                    value_vars=y_cols,
                    var_name="metric",
                    value_name="value",
                )
                preview_figure = px.area(melted, x=resolved_x, y="value", color="metric")
        elif chart_type == "Scatter":
            if len(y_cols) < 2:
                preview_warning = "Choose at least two numeric columns for a scatter plot."
            else:
                preview_figure = px.scatter(
                    viz_df,
                    x=y_cols[0],
                    y=y_cols[1],
                    color=None if color_col == "None" else color_col,
                    hover_data=all_columns[: min(6, len(all_columns))],
                )
        elif chart_type == "Bubble Chart":
            if len(y_cols) < 2:
                preview_warning = "Choose at least two numeric columns for a bubble chart."
            else:
                preview_figure = px.scatter(
                    viz_df,
                    x=y_cols[0],
                    y=y_cols[1],
                    size=None if size_col == "None" else size_col,
                    color=None if color_col == "None" else color_col,
                    hover_data=all_columns[: min(6, len(all_columns))],
                )
        elif chart_type == "Pie Chart":
            candidate = color_col if color_col != "None" else (categorical_cols[0] if categorical_cols else None)
            if candidate is None:
                preview_warning = "Pie chart needs at least one categorical column."
            else:
                pie_df = viz_df[candidate].astype(str).value_counts().head(12).reset_index()
                pie_df.columns = [candidate, "count"]
                preview_figure = px.pie(pie_df, names=candidate, values="count")
        elif chart_type == "Histogram":
            if not y_cols:
                preview_warning = "Choose one numeric column for a histogram."
            else:
                preview_figure = px.histogram(
                    viz_df,
                    x=y_cols[0],
                    color=None if color_col == "None" else color_col,
                    marginal="box",
                )
        elif chart_type == "Box Plot":
            if not y_cols:
                preview_warning = "Choose one numeric column for a box plot."
            else:
                preview_figure = px.box(
                    viz_df,
                    x=None if color_col == "None" else color_col,
                    y=y_cols[0],
                    color=None if color_col == "None" else color_col,
                    points="outliers",
                )
        elif chart_type == "Violin Plot":
            if not y_cols:
                preview_warning = "Choose one numeric column for a violin plot."
            else:
                preview_figure = px.violin(
                    viz_df,
                    y=y_cols[0],
                    x=None if color_col == "None" else color_col,
                    color=None if color_col == "None" else color_col,
                    box=True,
                    points="all",
                )
        elif chart_type == "Heatmap":
            numeric = require_numeric(df, minimum=2)
            if numeric:
                corr = df[numeric].corr(numeric_only=True)
                preview_figure = px.imshow(
                    corr,
                    text_auto=True,
                    aspect="auto",
                    color_continuous_scale="Viridis",
                )
        else:
            numeric = require_numeric(df, minimum=2)
            if numeric:
                pair_cols = y_cols[: min(4, len(y_cols))] if y_cols else numeric[: min(4, len(numeric))]
                pair_df = viz_df[pair_cols].dropna()
                if pair_df.empty:
                    preview_warning = "Pair plot needs numeric rows without missing values."
                else:
                    pair_grid = sns.pairplot(pair_df.head(150), corner=True)
                    st.pyplot(pair_grid.figure)
                    plt.close(pair_grid.figure)

        if preview_warning:
            st.warning(preview_warning)
        elif preview_figure is not None:
            st.plotly_chart(preview_figure, use_container_width=True)
            try:
                png_bytes = figure_to_png_bytes(preview_figure)
            except Exception as error:
                st.info(f"PNG export is unavailable right now: {error}")
            else:
                st.download_button(
                    "Download Preview as PNG",
                    data=png_bytes,
                    file_name="lumino_chart_preview.png",
                    mime="image/png",
                    use_container_width=False,
                )


def render_pandas_tools(df, functions):
    for function_id in functions:
        if function_id == "describe":
            st.markdown("#### Describe Output")
            st.dataframe(df.describe(include="all").transpose().fillna(""), use_container_width=True)
        elif function_id == "dtypes":
            dtype_df = pd.DataFrame({"column": df.columns, "dtype": [str(dtype) for dtype in df.dtypes]})
            st.markdown("#### Schema")
            st.dataframe(dtype_df, use_container_width=True, hide_index=True)
        elif function_id == "missing":
            missing_df = df.isna().sum().sort_values(ascending=False).reset_index()
            missing_df.columns = ["column", "missing_values"]
            st.markdown("#### Missing Values")
            st.dataframe(missing_df, use_container_width=True, hide_index=True)
        elif function_id == "correlation":
            numeric = require_numeric(df, minimum=2)
            if numeric:
                corr = df[numeric].corr(numeric_only=True)
                st.markdown("#### Correlation Matrix")
                st.dataframe(corr.style.format("{:.3f}"), use_container_width=True)
        elif function_id == "groupby":
            numeric = get_numeric_columns(df)
            categorical = get_categorical_columns(df)
            if numeric and categorical:
                grouped = (
                    df.groupby(categorical[0])[numeric[0]]
                    .agg(["count", "mean", "median", "min", "max"])
                    .reset_index()
                )
                st.markdown(f"#### Grouped by `{categorical[0]}`")
                st.dataframe(grouped, use_container_width=True, hide_index=True)
            else:
                st.info("Group-by view needs at least one categorical and one numeric column.")


def render_numpy_tools(df, functions):
    numeric = require_numeric(df, minimum=1)
    if not numeric:
        return
    numeric_df = df[numeric].dropna()
    matrix = numeric_df.to_numpy()

    for function_id in functions:
        if function_id == "array_stats":
            stats_df = pd.DataFrame(
                {
                    "column": numeric,
                    "mean": np.mean(matrix, axis=0),
                    "median": np.median(matrix, axis=0),
                    "std": np.std(matrix, axis=0),
                }
            )
            st.markdown("#### Array Statistics")
            st.dataframe(stats_df, use_container_width=True, hide_index=True)
        elif function_id == "percentiles":
            percentiles = np.percentile(matrix, [25, 50, 75], axis=0).transpose()
            pct_df = pd.DataFrame(percentiles, columns=["p25", "p50", "p75"])
            pct_df.insert(0, "column", numeric)
            st.markdown("#### Percentiles")
            st.dataframe(pct_df, use_container_width=True, hide_index=True)
        elif function_id == "covariance":
            if len(numeric) < 2:
                st.info("Covariance needs at least two numeric columns.")
            else:
                cov = np.cov(matrix, rowvar=False)
                cov_df = pd.DataFrame(cov, index=numeric, columns=numeric)
                st.markdown("#### Covariance Matrix")
                st.dataframe(cov_df.style.format("{:.3f}"), use_container_width=True)


def render_matplotlib_tools(df, functions):
    numeric = require_numeric(df, minimum=1)
    if not numeric:
        return

    for function_id in functions:
        fig, ax = plt.subplots(figsize=(8, 4))
        if function_id == "histogram":
            ax.hist(df[numeric[0]].dropna(), bins=20, color="#38bdf8", edgecolor="#082f49")
            ax.set_title(f"Histogram of {numeric[0]}")
            st.pyplot(fig)
        elif function_id == "boxplot":
            df[numeric].plot(kind="box", ax=ax)
            ax.set_title("Box Plot of Numeric Columns")
            st.pyplot(fig)
        elif function_id == "trend":
            df[numeric[: min(3, len(numeric))]].reset_index(drop=True).plot(ax=ax)
            ax.set_title("Trend Across Index")
            ax.set_xlabel("Row Index")
            st.pyplot(fig)
        plt.close(fig)


def render_seaborn_tools(df, functions):
    numeric = get_numeric_columns(df)
    categorical = get_categorical_columns(df)

    for function_id in functions:
        fig, ax = plt.subplots(figsize=(8, 4))
        if function_id == "heatmap":
            numeric_cols = require_numeric(df, minimum=2)
            if numeric_cols:
                sns.heatmap(df[numeric_cols].corr(numeric_only=True), annot=True, cmap="mako", ax=ax)
                ax.set_title("Seaborn Correlation Heatmap")
                st.pyplot(fig)
        elif function_id == "distribution":
            if numeric:
                sns.histplot(df[numeric[0]].dropna(), kde=True, ax=ax, color="#22c55e")
                ax.set_title(f"Distribution of {numeric[0]}")
                st.pyplot(fig)
            else:
                st.info("Distribution view needs a numeric column.")
        elif function_id == "countplot":
            if categorical:
                top_counts = df[categorical[0]].astype(str).value_counts().head(12).index
                sample = df[df[categorical[0]].astype(str).isin(top_counts)].copy()
                sns.countplot(data=sample, y=categorical[0], order=top_counts, ax=ax, color="#a855f7")
                ax.set_title(f"Count Plot for {categorical[0]}")
                st.pyplot(fig)
            else:
                st.info("Count plot needs a categorical column.")
        plt.close(fig)


def render_plotly_tools(df, functions):
    numeric = get_numeric_columns(df)

    for function_id in functions:
        if function_id == "interactive_bar":
            if numeric:
                means = df[numeric].mean().sort_values(ascending=False).reset_index()
                means.columns = ["column", "mean"]
                fig = px.bar(means, x="column", y="mean", color="mean", color_continuous_scale="Blues")
                st.plotly_chart(fig, use_container_width=True)
            else:
                st.info("Interactive bar view needs numeric columns.")
        elif function_id == "interactive_scatter":
            if len(numeric) >= 2:
                fig = px.scatter(df, x=numeric[0], y=numeric[1], color=numeric[0], trendline="ols")
                st.plotly_chart(fig, use_container_width=True)
            else:
                st.info("Interactive scatter needs at least two numeric columns.")
        elif function_id == "interactive_line":
            if numeric:
                plot_df = df[numeric[: min(4, len(numeric))]].reset_index().melt(
                    id_vars="index", var_name="column", value_name="value"
                )
                fig = px.line(plot_df, x="index", y="value", color="column")
                st.plotly_chart(fig, use_container_width=True)
            else:
                st.info("Interactive line view needs numeric columns.")


def render_sklearn_tools(df, functions):
    numeric = require_numeric(df, minimum=2)
    if not numeric:
        return

    clean_df = df[numeric].dropna()
    if clean_df.empty:
        st.info("Scikit-learn tools need rows without missing numeric values.")
        return

    for function_id in functions:
        if function_id == "linear_regression":
            x = clean_df[[numeric[0]]]
            y = clean_df[numeric[1]]
            model = LinearRegression()
            model.fit(x, y)
            preds = model.predict(x)
            summary_df = pd.DataFrame(
                {
                    "metric": ["coefficient", "intercept", "r2_score"],
                    "value": [model.coef_[0], model.intercept_, model.score(x, y)],
                }
            )
            st.markdown("#### Linear Regression")
            st.dataframe(summary_df, use_container_width=True, hide_index=True)
            fig = px.scatter(clean_df, x=numeric[0], y=numeric[1], trendline="ols")
            fig.add_scatter(x=clean_df[numeric[0]], y=preds, mode="lines", name="prediction")
            st.plotly_chart(fig, use_container_width=True)
        elif function_id == "kmeans":
            feature_count = min(4, len(numeric))
            scaler = StandardScaler()
            scaled = scaler.fit_transform(clean_df[numeric[:feature_count]])
            kmeans = KMeans(n_clusters=min(3, len(clean_df)), n_init=10, random_state=42)
            labels = kmeans.fit_predict(scaled)
            clustered = clean_df[numeric[:feature_count]].copy()
            clustered["cluster"] = labels.astype(str)
            if feature_count >= 2:
                fig = px.scatter(
                    clustered,
                    x=numeric[0],
                    y=numeric[1],
                    color="cluster",
                    title="KMeans Clusters",
                )
                st.plotly_chart(fig, use_container_width=True)
            st.dataframe(
                clustered["cluster"].value_counts().rename_axis("cluster").reset_index(name="rows"),
                use_container_width=True,
                hide_index=True,
            )
        elif function_id == "pca":
            feature_count = min(4, len(numeric))
            scaler = StandardScaler()
            scaled = scaler.fit_transform(clean_df[numeric[:feature_count]])
            projection = PCA(n_components=2).fit_transform(scaled)
            pca_df = pd.DataFrame(projection, columns=["PC1", "PC2"])
            fig = px.scatter(pca_df, x="PC1", y="PC2", title="PCA Projection")
            st.plotly_chart(fig, use_container_width=True)


def render_scipy_tools(df, functions):
    numeric = require_numeric(df, minimum=2)
    if not numeric:
        return

    clean_df = df[numeric].dropna()
    if clean_df.empty:
        st.info("SciPy tools need rows without missing numeric values.")
        return

    for function_id in functions:
        if function_id == "pearson":
            corr, p_value = stats.pearsonr(clean_df[numeric[0]], clean_df[numeric[1]])
            result_df = pd.DataFrame(
                {
                    "metric": ["pearson_r", "p_value"],
                    "value": [corr, p_value],
                }
            )
            st.markdown("#### Pearson Correlation")
            st.dataframe(result_df, use_container_width=True, hide_index=True)
        elif function_id == "normaltest":
            rows = []
            for column in numeric:
                series = clean_df[column]
                if len(series) >= 8:
                    score, p_value = stats.normaltest(series)
                    rows.append({"column": column, "statistic": score, "p_value": p_value})
            if rows:
                st.markdown("#### Normality Test")
                st.dataframe(pd.DataFrame(rows), use_container_width=True, hide_index=True)
            else:
                st.info("Normality test needs at least 8 valid values per column.")
        elif function_id == "zscore":
            zscores = np.abs(stats.zscore(clean_df, nan_policy="omit"))
            outlier_counts = (zscores > 3).sum(axis=0)
            outlier_df = pd.DataFrame({"column": clean_df.columns, "outliers": outlier_counts})
            st.markdown("#### Z-score Outliers")
            st.dataframe(outlier_df, use_container_width=True, hide_index=True)


def render_statsmodels_tools(df, functions):
    numeric = require_numeric(df, minimum=2)
    if not numeric:
        return

    clean_df = df[numeric].dropna()
    if clean_df.empty:
        st.info("Statsmodels tools need rows without missing numeric values.")
        return

    target = clean_df[numeric[0]]
    predictors = clean_df[numeric[1 : min(4, len(numeric))]]

    for function_id in functions:
        if function_id == "ols":
            x = sm.add_constant(predictors)
            model = sm.OLS(target, x).fit()
            st.markdown("#### OLS Regression Summary")
            st.text(model.summary().as_text())
        elif function_id == "quantile":
            x = sm.add_constant(clean_df[[numeric[1]]])
            model = sm.QuantReg(target, x).fit(q=0.5)
            st.markdown("#### Quantile Regression (Median)")
            st.text(model.summary().as_text())
        elif function_id == "acf":
            acf_values = acf(target, nlags=min(20, len(target) - 1), fft=False)
            acf_df = pd.DataFrame({"lag": range(len(acf_values)), "acf": acf_values})
            fig = px.bar(acf_df, x="lag", y="acf", title=f"Autocorrelation of {numeric[0]}")
            st.plotly_chart(fig, use_container_width=True)


RENDERERS = {
    "Pandas": render_pandas_tools,
    "NumPy": render_numpy_tools,
    "Matplotlib": render_matplotlib_tools,
    "Seaborn": render_seaborn_tools,
    "Plotly": render_plotly_tools,
    "Scikit-learn": render_sklearn_tools,
    "SciPy": render_scipy_tools,
    "Statsmodels": render_statsmodels_tools,
}


def render_results_page():
    st.title("Window 3: Multi-Library Results Lab")
    st.caption(
        "Review the outputs from all the toolboxes and actions you turned on."
    )

    df = st.session_state.dataframe
    if df is None:
        st.warning("Upload a dataset first.")
        return

    selected_libraries = st.session_state.selected_libraries
    selected_functions = st.session_state.selected_functions

    top_col1, top_col2, top_col3 = st.columns([1, 1, 1])
    with top_col1:
        if st.button("Back to Library Selection"):
            st.session_state.page = "Upload & Library Selection"
            st.rerun()
    with top_col2:
        if st.button("Open Chart Builder"):
            st.session_state.page = "Visualization Builder"
            st.rerun()
    with top_col3:
        st.metric("Selected Libraries", len(selected_libraries))

    if not selected_libraries:
        st.info("No libraries selected yet. Go back and choose the tools you want.")
        return

    report_payload = build_report_payload(
        df,
        selected_libraries,
        selected_functions,
        dataset_name=st.session_state.dataset_name,
    )
    report_json = json.dumps(report_payload, indent=2, default=str)
    report_text = build_text_report(report_payload)
    report_pdf = build_pdf_report(report_payload, df)
    preview_csv = df.head(100).to_csv(index=False).encode("utf-8")
    summary_csv = pd.DataFrame(report_payload["numeric_summary"]).transpose().to_csv(index=True).encode("utf-8")

    st.markdown("### Downloadable Reports")
    dl1, dl2, dl3, dl4 = st.columns(4)
    with dl1:
        st.download_button(
            "Download JSON Report",
            data=report_json,
            file_name="lumino_analysis_report.json",
            mime="application/json",
            use_container_width=True,
        )
    with dl2:
        st.download_button(
            "Download Text Report",
            data=report_text,
            file_name="lumino_analysis_report.txt",
            mime="text/plain",
            use_container_width=True,
        )
    with dl3:
        st.download_button(
            "Download Preview CSV",
            data=preview_csv,
            file_name="lumino_preview_rows.csv",
            mime="text/csv",
            use_container_width=True,
        )
    with dl4:
        st.download_button(
            "Download PDF Report",
            data=report_pdf,
            file_name="lumino_analysis_report.pdf",
            mime="application/pdf",
            use_container_width=True,
        )
    st.download_button(
        "Download Numeric Summary CSV",
        data=summary_csv,
        file_name="lumino_numeric_summary.csv",
        mime="text/csv",
        use_container_width=False,
    )

    tabs = st.tabs(selected_libraries)
    for tab, library_name in zip(tabs, selected_libraries):
        with tab:
            st.subheader(library_name)
            st.write(LIBRARY_CATALOG[library_name]["description"])
            functions = selected_functions.get(library_name, [])
            if not functions:
                st.info("No functions selected for this library.")
            else:
                RENDERERS[library_name](df, functions)


def render_sidebar():
    st.sidebar.title("Navigation")
    page = st.sidebar.radio(
        "Go to window",
        ["Upload & Library Selection", "Visualization Builder", "Results Lab"],
        index=["Upload & Library Selection", "Visualization Builder", "Results Lab"].index(
            st.session_state.page
        ),
    )
    st.session_state.page = page

    st.sidebar.markdown("---")
    st.sidebar.caption("Chosen toolboxes")
    if st.session_state.selected_libraries:
        for library_name in st.session_state.selected_libraries:
            st.sidebar.write(f"- {library_name}")
    else:
        st.sidebar.write("No toolboxes selected yet.")

    if st.session_state.dataset_name:
        st.sidebar.markdown("---")
        st.sidebar.caption("Dataset in memory")
        st.sidebar.write(st.session_state.dataset_name)


def main():
    initialize_state()
    sync_dataset_from_query()
    render_sidebar()

    if st.session_state.page == "Upload & Library Selection":
        render_upload_page()
    elif st.session_state.page == "Visualization Builder":
        render_chart_builder()
    else:
        render_results_page()


if __name__ == "__main__":
    main()
