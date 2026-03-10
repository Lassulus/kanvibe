self:
{ config, lib, pkgs, ... }:

let
  cfg = config.services.kanvibe;
  kanvibe = self.packages.${pkgs.system}.kanvibe;
in
{
  options.services.kanvibe = {
    enable = lib.mkEnableOption "KanVibe AI agent kanban board";

    package = lib.mkPackageOption pkgs "kanvibe" {
      default = kanvibe;
    };

    port = lib.mkOption {
      type = lib.types.port;
      default = 4885;
      description = "HTTP port for the KanVibe web interface.";
    };

    dbPort = lib.mkOption {
      type = lib.types.port;
      default = 5432;
      description = "PostgreSQL port to connect to.";
    };

    user = lib.mkOption {
      type = lib.types.str;
      default = "kanvibe";
      description = "User account under which KanVibe runs.";
    };

    group = lib.mkOption {
      type = lib.types.str;
      default = "kanvibe";
      description = "Group under which KanVibe runs.";
    };

    dataDir = lib.mkOption {
      type = lib.types.path;
      default = "/var/lib/kanvibe";
      description = "Working directory for KanVibe.";
    };

    passwordFile = lib.mkOption {
      type = lib.types.nullOr lib.types.path;
      default = null;
      description = ''
        Path to a file containing the database/login password.
        If null, defaults to "changeme".
      '';
    };

    openFirewall = lib.mkOption {
      type = lib.types.bool;
      default = false;
      description = "Whether to open the firewall for the KanVibe port.";
    };

    postgresql = {
      enable = lib.mkOption {
        type = lib.types.bool;
        default = true;
        description = "Whether to configure a local PostgreSQL instance for KanVibe.";
      };
    };

    nginx = {
      enable = lib.mkOption {
        type = lib.types.bool;
        default = false;
        description = "Whether to configure an nginx reverse proxy.";
      };

      domain = lib.mkOption {
        type = lib.types.str;
        default = "kanvibe.localhost";
        description = "Domain name for the nginx virtual host.";
      };

      enableACME = lib.mkOption {
        type = lib.types.bool;
        default = false;
        description = "Whether to enable ACME/Let's Encrypt for the domain.";
      };
    };
  };

  config = lib.mkIf cfg.enable {
    users.users.${cfg.user} = {
      isSystemUser = true;
      inherit (cfg) group;
      home = cfg.dataDir;
      createHome = true;
    };

    users.groups.${cfg.group} = { };

    # Local PostgreSQL setup
    services.postgresql = lib.mkIf cfg.postgresql.enable {
      enable = true;
      ensureDatabases = [ "kanvibe" ];
      ensureUsers = [
        {
          name = cfg.user;
          ensureDBOwnership = true;
        }
      ];
    };

    systemd.services.kanvibe = {
      description = "KanVibe AI Agent Kanban Board";
      wantedBy = [ "multi-user.target" ];
      after = [ "network-online.target" ]
        ++ lib.optional cfg.postgresql.enable "postgresql.service";
      wants = [ "network-online.target" ];
      requires = lib.optional cfg.postgresql.enable "postgresql.service";

      environment = {
        PORT = toString cfg.port;
        NODE_ENV = "production";
        KANVIBE_USER = cfg.user;
      };

      path = with pkgs; [
        tmux
        git
        openssh
      ];

      serviceConfig = {
        Type = "simple";
        User = cfg.user;
        Group = cfg.group;
        WorkingDirectory = cfg.dataDir;
        ExecStart = let
          startScript = pkgs.writeShellScript "kanvibe-start" ''
            ${lib.optionalString (cfg.passwordFile != null) ''
              export KANVIBE_PASSWORD="$(cat ${cfg.passwordFile})"
            ''}
            ${lib.optionalString (cfg.passwordFile == null) ''
              export KANVIBE_PASSWORD="changeme"
            ''}
            export DATABASE_URL="postgresql://$KANVIBE_USER:$KANVIBE_PASSWORD@localhost:${toString cfg.dbPort}/kanvibe"
            exec ${cfg.package}/bin/kanvibe
          '';
        in toString startScript;
        Restart = "on-failure";
        RestartSec = 10;

        # Hardening
        NoNewPrivileges = true;
        ProtectSystem = "strict";
        ProtectHome = "read-only";
        ReadWritePaths = [ cfg.dataDir ];
        PrivateTmp = true;
      };
    };

    networking.firewall.allowedTCPPorts = lib.mkIf cfg.openFirewall [
      cfg.port
      (cfg.port - 1)  # WebSocket port
    ];

    services.nginx = lib.mkIf cfg.nginx.enable {
      enable = true;
      virtualHosts.${cfg.nginx.domain} = {
        enableACME = cfg.nginx.enableACME;
        forceSSL = cfg.nginx.enableACME;
        locations."/" = {
          proxyPass = "http://127.0.0.1:${toString cfg.port}";
          proxyWebsockets = true;
          extraConfig = ''
            proxy_set_header Host $host;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_read_timeout 300s;
            proxy_send_timeout 300s;
          '';
        };
        # WebSocket terminal proxy on separate port
        locations."/api/terminal/" = {
          proxyPass = "http://127.0.0.1:${toString (cfg.port - 1)}";
          proxyWebsockets = true;
          extraConfig = ''
            proxy_set_header Host $host;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_read_timeout 3600s;
            proxy_send_timeout 3600s;
          '';
        };
        locations."/api/board/" = {
          proxyPass = "http://127.0.0.1:${toString (cfg.port - 1)}";
          proxyWebsockets = true;
          extraConfig = ''
            proxy_set_header Host $host;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
          '';
        };
      };
    };
  };
}
